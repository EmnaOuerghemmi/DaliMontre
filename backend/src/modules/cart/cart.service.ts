import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Prisma } from '@prisma/client';
import { randomToken, sha256 } from '../../common/crypto';
import { conflict, notFound } from '../../common/errors';
import { formatMoney, formatMoneyOrNull } from '../../common/money';
import { PrismaService } from '../../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { computeTotals } from './pricing';

export const CART_COOKIE = 'cart_token';
export const GUEST_CART_DAYS = 30;
const MAX_PER_LINE = 20;

/** Propriétaire d'un panier : un compte, ou le jeton d'un visiteur. */
export type CartOwner = { userId: string } | { token: string };

export const cartInclude = {
  items: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    include: {
      variant: true,
      product: {
        include: { images: { orderBy: { position: 'asc' }, take: 1 }, category: true, brand: true, variants: { where: { isActive: true }, select: { id: true } } },
      },
    },
  },
} satisfies Prisma.CartInclude;

export type CartLine = Prisma.CartGetPayload<{ include: typeof cartInclude }>['items'][number];
export type LineIssue = 'UNAVAILABLE' | 'OUT_OF_STOCK' | 'INSUFFICIENT_STOCK' | null;

/** État commandable d'une ligne, recalculé à partir du produit actuel. */
export function inspectLine({ product, variant, variantId, quantity }: CartLine) {
  const visible = product.isPublished && product.category.isActive && product.brand.isActive;
  // Le produit a pu gagner ou perdre ses variantes depuis l'ajout au panier.
  const coherent = variantId ? !!variant?.isActive : product.variants.length === 0;
  const available = visible && coherent;
  const stock = available ? (variant?.stock ?? product.stock) : 0;
  const issue: LineIssue = !available ? 'UNAVAILABLE' : stock === 0 ? 'OUT_OF_STOCK' : quantity > stock ? 'INSUFFICIENT_STOCK' : null;
  const unitPrice = product.effectivePrice.add(variant?.priceDelta ?? 0);
  return { stock, issue, unitPrice };
}

const lineKey = (productId: string, variantId?: string | null) => `${productId}:${variantId ?? ''}`;
const ownerWhere = (owner: CartOwner) => ('userId' in owner ? { userId: owner.userId } : { tokenHash: sha256(owner.token) });

@Injectable()
export class CartService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  newGuestToken() {
    return randomToken();
  }

  async view(owner: CartOwner | null) {
    const [cart, settings] = await Promise.all([
      owner ? this.prisma.cart.findUnique({ where: ownerWhere(owner), include: cartInclude }) : null,
      this.settings.get(),
    ]);
    const lines = (cart?.items ?? []).map((item) => ({ item, ...inspectLine(item) }));
    const purchasable = lines.filter((l) => l.issue !== 'UNAVAILABLE' && l.issue !== 'OUT_OF_STOCK');
    const totals = computeTotals(
      purchasable.map((l) => ({ unitPrice: l.unitPrice, quantity: l.item.quantity })),
      settings,
    );
    return {
      items: lines.map(({ item, stock, issue, unitPrice }) => ({
        id: item.id,
        productId: item.productId,
        variantId: item.variantId,
        slug: item.product.slug,
        name: item.product.name,
        variantName: item.variant?.name ?? null,
        brandName: item.product.brand.name,
        imageUrl: item.product.images[0]?.url ?? null,
        quantity: item.quantity,
        maxQuantity: Math.min(stock, MAX_PER_LINE),
        unitPrice: formatMoney(unitPrice),
        lineTotal: formatMoney(unitPrice.mul(item.quantity)),
        issue,
      })),
      count: lines.reduce((n, l) => n + l.item.quantity, 0),
      subtotal: formatMoney(totals.subtotal),
      shippingFee: formatMoney(totals.shippingFee),
      total: formatMoney(totals.total),
      freeShippingThreshold: formatMoneyOrNull(settings.freeShippingThreshold),
      canCheckout: lines.length > 0 && lines.every((l) => l.issue === null),
    };
  }

  async add(owner: CartOwner, input: { productId: string; variantId?: string | null; quantity: number }) {
    const cart = await this.prisma.cart.upsert({ where: ownerWhere(owner), create: ownerWhere(owner), update: { updatedAt: new Date() } });
    const key = lineKey(input.productId, input.variantId);
    const existing = await this.prisma.cartItem.findUnique({ where: { cartId_lineKey: { cartId: cart.id, lineKey: key } } });
    const quantity = (existing?.quantity ?? 0) + input.quantity;
    await this.assertAvailable(input.productId, input.variantId ?? null, quantity);
    await this.prisma.cartItem.upsert({
      where: { cartId_lineKey: { cartId: cart.id, lineKey: key } },
      create: { cartId: cart.id, productId: input.productId, variantId: input.variantId ?? null, lineKey: key, quantity },
      update: { quantity },
    });
    return this.view(owner);
  }

  async setQuantity(owner: CartOwner, itemId: string, quantity: number) {
    const item = await this.prisma.cartItem.findFirst({ where: { id: itemId, cart: ownerWhere(owner) } });
    if (!item) throw notFound('Article');
    await this.assertAvailable(item.productId, item.variantId, quantity);
    await this.prisma.cartItem.update({ where: { id: itemId }, data: { quantity, cart: { update: { updatedAt: new Date() } } } });
    return this.view(owner);
  }

  async remove(owner: CartOwner, itemId: string) {
    await this.prisma.cartItem.deleteMany({ where: { id: itemId, cart: ownerWhere(owner) } });
    return this.view(owner);
  }

  /** À la connexion, le panier du visiteur rejoint celui du compte. Les quantités sont bornées par le stock. */
  async mergeGuestCart(token: string, userId: string) {
    const guest = await this.prisma.cart.findUnique({ where: { tokenHash: sha256(token) }, include: cartInclude });
    if (!guest) return;
    await this.prisma.$transaction(async (tx) => {
      const cart = await tx.cart.upsert({ where: { userId }, create: { userId }, update: {} });
      for (const item of guest.items) {
        const { stock, issue } = inspectLine(item);
        if (issue === 'UNAVAILABLE' || issue === 'OUT_OF_STOCK') continue;
        const where = { cartId_lineKey: { cartId: cart.id, lineKey: item.lineKey } };
        const existing = await tx.cartItem.findUnique({ where });
        const quantity = Math.min((existing?.quantity ?? 0) + item.quantity, stock, MAX_PER_LINE);
        await tx.cartItem.upsert({
          where,
          create: { cartId: cart.id, productId: item.productId, variantId: item.variantId, lineKey: item.lineKey, quantity },
          update: { quantity },
        });
      }
      await tx.cart.deleteMany({ where: { id: guest.id } });
    });
  }

  @Cron(CronExpression.EVERY_DAY_AT_4AM)
  async purgeAbandonedGuestCarts() {
    await this.prisma.cart.deleteMany({
      where: { userId: null, updatedAt: { lt: new Date(Date.now() - GUEST_CART_DAYS * 86_400_000) } },
    });
  }

  private async assertAvailable(productId: string, variantId: string | null, quantity: number) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, isPublished: true, category: { isActive: true }, brand: { isActive: true } },
      include: { variants: { where: { isActive: true } } },
    });
    if (!product) throw notFound('Produit');
    if (product.variants.length && !variantId) throw conflict('VARIANT_REQUIRED', 'Choisissez une variante.');
    const variant = variantId ? product.variants.find((x) => x.id === variantId) : undefined;
    if (variantId && !variant) throw notFound('Variante');
    const stock = variant?.stock ?? product.stock;
    if (stock === 0) throw conflict('OUT_OF_STOCK', 'Cet article est épuisé.', { available: 0 });
    if (quantity > stock) {
      throw conflict('INSUFFICIENT_STOCK', `Il ne reste que ${stock} exemplaire(s) de cet article.`, { available: stock });
    }
    if (quantity > MAX_PER_LINE) throw conflict('QUANTITY_LIMIT', `${MAX_PER_LINE} exemplaires au maximum par article.`);
  }
}
