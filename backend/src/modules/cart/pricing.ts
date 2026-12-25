import { Prisma } from '@prisma/client';

export interface ShippingRules {
  shippingFee: Prisma.Decimal;
  freeShippingThreshold: Prisma.Decimal | null;
}

/** Seul endroit où un total est calculé : panier et commande partagent donc le même résultat. */
export function computeTotals(lines: { unitPrice: Prisma.Decimal; quantity: number }[], rules: ShippingRules) {
  const subtotal = lines.reduce((sum, l) => sum.add(l.unitPrice.mul(l.quantity)), new Prisma.Decimal(0));
  const free = rules.freeShippingThreshold !== null && subtotal.gte(rules.freeShippingThreshold);
  const shippingFee = lines.length === 0 || free ? new Prisma.Decimal(0) : rules.shippingFee;
  return { subtotal, shippingFee, total: subtotal.add(shippingFee) };
}
