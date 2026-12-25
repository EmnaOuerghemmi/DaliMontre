import { randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { type OrderStatus, Prisma } from '@prisma/client';
import { sha256 } from '../../common/crypto';
import { conflict, notFound } from '../../common/errors';
import { Events, type OrderStatusChangedEvent } from '../../common/events';
import { formatMoney } from '../../common/money';
import { paginated, type Pagination, skipTake } from '../../common/pagination';
import { type Db, PrismaService } from '../../prisma/prisma.service';
import { cartInclude, type CartOwner, inspectLine } from '../cart/cart.service';
import { computeTotals } from '../cart/pricing';
import { lockProducts, syncProductStock } from '../products/stock';
import { SettingsService } from '../settings/settings.service';
import { canTransition } from './order-status';
import { orderInclude, presentAdminOrder, presentOrder } from './order.presenter';
import type { AdminOrdersQueryDto, CreateOrderDto } from './orders.dto';

/** Sans 0/O ni 1/I/L : le numéro est souvent dicté au téléphone. */
const NUMBER_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly events: EventEmitter2,
  ) {}

  /**
   * Transforme le panier enregistré en base en commande. Tout se passe dans une transaction :
   * verrou du panier, verrou des produits, contrôle du stock, calcul des prix, puis écriture.
   */
  async create(owner: CartOwner | null, dto: CreateOrderDto) {
    if (!owner) throw conflict('CART_EMPTY', 'Votre panier est vide.');
    const userId = 'userId' in owner ? owner.userId : null;

    const { order, historyId } = await this.prisma.$transaction(
      async (tx) => {
        const cartId = await this.lockCart(tx, owner);
        const replay = await tx.order.findUnique({ where: { idempotencyKey: dto.idempotencyKey }, include: orderInclude });
        if (replay) {
          if (replay.userId !== userId || replay.email !== dto.email) throw conflict('DUPLICATE_REQUEST', 'Actualisez la page puis réessayez.');
          return { order: replay, historyId: null };
        }

        const lines = await this.loadLines(tx, cartId);
        const totals = computeTotals(lines, await this.settings.get(tx));
        if (formatMoney(totals.total) !== dto.expectedTotal) {
          throw conflict('PRICE_CHANGED', 'Le montant a changé depuis votre dernière visite. Vérifiez le nouveau total avant de confirmer.', {
            total: formatMoney(totals.total),
          });
        }

        await this.takeStock(tx, lines);
        const order = await tx.order.create({
          data: {
            number: this.generateNumber(),
            userId,
            email: dto.email,
            firstName: dto.firstName,
            lastName: dto.lastName,
            phone: dto.phone,
            addressLine: dto.addressLine,
            governorate: dto.governorate,
            city: dto.city,
            postalCode: dto.postalCode,
            note: dto.note,
            idempotencyKey: dto.idempotencyKey,
            termsAcceptedAt: new Date(),
            ...totals,
            items: {
              create: lines.map((l) => ({
                productId: l.productId,
                variantId: l.variantId,
                name: l.name,
                variantName: l.variantName,
                sku: l.sku,
                imageUrl: l.imageUrl,
                unitPrice: l.unitPrice,
                quantity: l.quantity,
                lineTotal: l.unitPrice.mul(l.quantity),
              })),
            },
          },
        });
        const history = await tx.orderStatusHistory.create({ data: { orderId: order.id, toStatus: 'PENDING', changedById: userId } });
        await tx.cartItem.deleteMany({ where: { cartId } });
        if (userId && dto.saveAddress) await this.saveAddress(tx, userId, dto);
        return { order: await tx.order.findUniqueOrThrow({ where: { id: order.id }, include: orderInclude }), historyId: history.id };
      },
      { timeout: 15_000, maxWait: 10_000 },
    );
    if (historyId) this.emitChange(historyId);
    return presentOrder(order);
  }

  async changeStatus(orderId: string, to: OrderStatus, note: string | null, adminId: string) {
    const historyId = await this.prisma.$transaction(async (tx) => {
      const [locked] = await tx.$queryRaw<{ status: OrderStatus }[]>`SELECT status FROM "Order" WHERE id = ${orderId}::uuid FOR UPDATE`;
      if (!locked) throw notFound('Commande');
      if (locked.status === to) throw conflict('STATUS_UNCHANGED', 'La commande a déjà ce statut.');
      if (!canTransition(locked.status, to)) {
        throw conflict('INVALID_TRANSITION', 'Ce changement de statut est impossible à cette étape.', { from: locked.status, to });
      }
      if (to === 'CANCELLED') await this.returnStock(tx, orderId);
      await tx.order.update({ where: { id: orderId }, data: { status: to } });
      const history = await tx.orderStatusHistory.create({
        data: { orderId, fromStatus: locked.status, toStatus: to, note, changedById: adminId },
      });
      return history.id;
    });
    this.emitChange(historyId);
    return this.getForAdmin(orderId);
  }

  async listMine(userId: string, page: Pagination) {
    const where = { userId };
    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({ where, orderBy: { createdAt: 'desc' }, ...skipTake(page), include: orderInclude }),
      this.prisma.order.count({ where }),
    ]);
    return paginated(orders.map(presentOrder), total, page);
  }

  async getMine(userId: string, number: string) {
    const order = await this.prisma.order.findFirst({ where: { number, userId }, include: orderInclude });
    if (!order) throw notFound('Commande');
    return presentOrder(order);
  }

  /** Suivi sans compte : il faut connaître à la fois le numéro et l'email. */
  async track(number: string, email: string) {
    const order = await this.prisma.order.findFirst({ where: { number, email }, include: orderInclude });
    if (!order) throw notFound('Commande');
    return presentOrder(order);
  }

  async listForAdmin({ page, limit, q, status, userId, from, to }: AdminOrdersQueryDto) {
    const and: Prisma.OrderWhereInput[] = [];
    for (const word of q?.split(/\s+/).filter(Boolean) ?? []) {
      const match = { contains: word.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const };
      and.push({ OR: [{ number: match }, { firstName: match }, { lastName: match }, { email: match }, { phone: match }] });
    }
    const where: Prisma.OrderWhereInput = {
      status,
      userId,
      AND: and,
      // La Tunisie est à UTC+1 toute l'année.
      createdAt: { ...(from && { gte: new Date(`${from}T00:00:00+01:00`) }), ...(to && { lte: new Date(`${to}T23:59:59.999+01:00`) }) },
    };
    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({ where, orderBy: { createdAt: 'desc' }, ...skipTake({ page, limit }), include: orderInclude }),
      this.prisma.order.count({ where }),
    ]);
    return paginated(orders.map(presentAdminOrder), total, { page, limit });
  }

  async getForAdmin(id: string) {
    const order = await this.prisma.order.findUnique({ where: { id }, include: orderInclude });
    if (!order) throw notFound('Commande');
    return presentAdminOrder(order);
  }

  private emitChange(historyId: string) {
    this.events.emit(Events.OrderStatusChanged, { historyId } satisfies OrderStatusChangedEvent);
  }

  /** Une seconde validation simultanée du même panier attend ici, puis le trouve vide. */
  private async lockCart(tx: Db, owner: CartOwner): Promise<string> {
    const condition = 'userId' in owner ? Prisma.sql`"userId" = ${owner.userId}::uuid` : Prisma.sql`"tokenHash" = ${sha256(owner.token)}`;
    const [cart] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Cart" WHERE ${condition} FOR UPDATE`;
    if (!cart) throw conflict('CART_EMPTY', 'Votre panier est vide.');
    return cart.id;
  }

  private async loadLines(tx: Db, cartId: string) {
    const refs = await tx.cartItem.findMany({ where: { cartId }, select: { productId: true } });
    if (!refs.length) throw conflict('CART_EMPTY', 'Votre panier est vide.');
    await lockProducts(tx, refs.map((r) => r.productId));
    // Relecture après le verrou : prix et stocks ne peuvent plus changer avant la fin de la transaction.
    const { items } = await tx.cart.findUniqueOrThrow({ where: { id: cartId }, include: cartInclude });
    const inspected = items.map((item) => ({ item, ...inspectLine(item) }));
    const problems = inspected.filter((l) => l.issue);
    if (problems.length) {
      throw conflict(
        'STOCK_CHANGED',
        'Certains articles ne sont plus disponibles dans la quantité demandée. Vérifiez votre panier.',
        problems.map((l) => ({ itemId: l.item.id, name: l.item.product.name, issue: l.issue, available: l.stock })),
      );
    }
    return inspected.map(({ item, unitPrice }) => ({
      productId: item.productId,
      variantId: item.variantId,
      name: item.product.name,
      variantName: item.variant?.name ?? null,
      sku: item.variant?.sku ?? item.product.sku,
      imageUrl: item.product.images[0]?.url ?? null,
      quantity: item.quantity,
      unitPrice,
    }));
  }

  private async takeStock(tx: Db, lines: { productId: string; variantId: string | null; quantity: number }[]) {
    for (const { productId, variantId, quantity } of lines) {
      await tx.product.update({ where: { id: productId }, data: { soldCount: { increment: quantity } } });
      if (variantId) {
        await tx.productVariant.update({ where: { id: variantId }, data: { stock: { decrement: quantity } } });
        await syncProductStock(tx, productId);
      } else {
        await tx.product.update({ where: { id: productId }, data: { stock: { decrement: quantity } } });
      }
    }
  }

  private async returnStock(tx: Db, orderId: string) {
    const items = await tx.orderItem.findMany({ where: { orderId } });
    await lockProducts(tx, items.flatMap((i) => i.productId ?? []));
    for (const { productId, variantId, variantName, quantity } of items) {
      if (!productId) continue;
      await tx.product.update({ where: { id: productId }, data: { soldCount: { decrement: quantity } } });
      if (variantId) {
        await tx.productVariant.update({ where: { id: variantId }, data: { stock: { increment: quantity } } });
        await syncProductStock(tx, productId);
      } else if (!variantName) {
        await tx.product.update({ where: { id: productId }, data: { stock: { increment: quantity } } });
      }
      // Variante supprimée depuis la vente : il n'y a plus de stock à recréditer.
    }
  }

  private async saveAddress(tx: Db, userId: string, dto: CreateOrderDto) {
    const { firstName, lastName, phone, governorate, city, postalCode, addressLine: line } = dto;
    const data = { userId, firstName, lastName, phone, governorate, city, postalCode, line };
    if (await tx.address.findFirst({ where: data })) return;
    const count = await tx.address.count({ where: { userId } });
    if (count < 10) await tx.address.create({ data: { ...data, isDefault: count === 0 } });
  }

  private generateNumber() {
    const now = new Date();
    const prefix = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const suffix = Array.from({ length: 6 }, () => NUMBER_ALPHABET[randomInt(NUMBER_ALPHABET.length)]).join('');
    return `${prefix}-${suffix}`;
  }
}
