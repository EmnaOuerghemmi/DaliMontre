import type { OrderStatus } from '@prisma/client';

/**
 * Transitions autorisées. Une commande expédiée peut encore être annulée : c'est le cas d'un colis
 * refusé à la livraison, fréquent avec le paiement à la réception. Le stock est alors restitué.
 */
export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};

export const canTransition = (from: OrderStatus, to: OrderStatus) => ORDER_TRANSITIONS[from].includes(to);

/** Commandes comptées dans le chiffre d'affaires : validées par la boutique et non annulées. */
export const REVENUE_STATUSES = ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'] as const satisfies OrderStatus[];
