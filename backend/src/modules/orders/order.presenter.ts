import { Prisma } from '@prisma/client';
import { formatMoney } from '../../common/money';
import { ORDER_TRANSITIONS } from './order-status';

export const orderInclude = {
  items: { include: { product: { select: { slug: true, isPublished: true } } } },
  history: { orderBy: { createdAt: 'asc' }, include: { changedBy: { select: { firstName: true, lastName: true } } } },
} satisfies Prisma.OrderInclude;

export type FullOrder = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

export const presentOrder = (o: FullOrder) => ({
  id: o.id,
  number: o.number,
  status: o.status,
  paymentMethod: o.paymentMethod,
  createdAt: o.createdAt,
  email: o.email,
  firstName: o.firstName,
  lastName: o.lastName,
  phone: o.phone,
  addressLine: o.addressLine,
  governorate: o.governorate,
  city: o.city,
  postalCode: o.postalCode,
  note: o.note,
  subtotal: formatMoney(o.subtotal),
  shippingFee: formatMoney(o.shippingFee),
  total: formatMoney(o.total),
  items: o.items.map((i) => ({
    id: i.id,
    productId: i.productId,
    slug: i.product?.isPublished ? i.product.slug : null,
    name: i.name,
    variantName: i.variantName,
    sku: i.sku,
    imageUrl: i.imageUrl,
    unitPrice: formatMoney(i.unitPrice),
    quantity: i.quantity,
    lineTotal: formatMoney(i.lineTotal),
  })),
  history: o.history.map((h) => ({
    status: h.toStatus,
    createdAt: h.createdAt,
    // Le motif n'est montré au client que pour une annulation ; ailleurs c'est une note interne.
    note: h.toStatus === 'CANCELLED' ? h.note : null,
  })),
});

export const presentAdminOrder = (o: FullOrder) => ({
  ...presentOrder(o),
  userId: o.userId,
  allowedTransitions: ORDER_TRANSITIONS[o.status],
  history: o.history.map((h) => ({
    status: h.toStatus,
    createdAt: h.createdAt,
    note: h.note,
    changedBy: h.changedBy ? `${h.changedBy.firstName} ${h.changedBy.lastName}` : null,
  })),
});
