import { Prisma } from '@prisma/client';
import { computeTotals } from './pricing';

const d = (v: string) => new Prisma.Decimal(v);
const rules = { shippingFee: d('8'), freeShippingThreshold: d('300') };

describe('computeTotals', () => {
  it('additionne les millimes sans erreur d’arrondi', () => {
    const t = computeTotals([{ unitPrice: d('0.1'), quantity: 3 }, { unitPrice: d('129.905'), quantity: 1 }], rules);
    expect([t.subtotal, t.shippingFee, t.total].map((x) => x.toFixed(3))).toEqual(['130.205', '8.000', '138.205']);
  });

  it('offre la livraison dès que le seuil est atteint', () => {
    expect(computeTotals([{ unitPrice: d('299.999'), quantity: 1 }], rules).shippingFee.toFixed(3)).toBe('8.000');
    expect(computeTotals([{ unitPrice: d('300'), quantity: 1 }], rules).shippingFee.toFixed(3)).toBe('0.000');
  });

  it('ne facture pas la livraison d’un panier vide, et la facture toujours sans seuil', () => {
    expect(computeTotals([], rules).total.toFixed(3)).toBe('0.000');
    expect(computeTotals([{ unitPrice: d('5000'), quantity: 1 }], { ...rules, freeShippingThreshold: null }).total.toFixed(3)).toBe('5008.000');
  });
});
