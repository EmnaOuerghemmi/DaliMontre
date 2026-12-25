import { OrderStatus } from '@prisma/client';
import { canTransition, ORDER_TRANSITIONS } from './order-status';

describe('transitions de statut', () => {
  it('suit le parcours normal', () => {
    const path: OrderStatus[] = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'];
    for (let i = 1; i < path.length; i++) expect(canTransition(path[i - 1]!, path[i]!)).toBe(true);
  });

  it.each([
    ['PENDING', 'SHIPPED'],
    ['CONFIRMED', 'PENDING'],
    ['DELIVERED', 'CANCELLED'],
    ['CANCELLED', 'CONFIRMED'],
  ] as [OrderStatus, OrderStatus][])('refuse %s vers %s', (from, to) => expect(canTransition(from, to)).toBe(false));

  it('ne permet jamais de revenir à un statut déjà atteint', () => {
    const reachable = (from: OrderStatus): OrderStatus[] => ORDER_TRANSITIONS[from].flatMap((s) => [s, ...reachable(s)]);
    for (const status of Object.values(OrderStatus)) expect(reachable(status)).not.toContain(status);
  });
});
