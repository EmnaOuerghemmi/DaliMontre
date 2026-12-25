import { Prisma } from '@prisma/client';

/** Les montants circulent en chaînes à trois décimales (millimes), jamais en flottants. */
export const formatMoney = (value: Prisma.Decimal) => value.toFixed(3);
export const formatMoneyOrNull = (value: Prisma.Decimal | null) => value?.toFixed(3) ?? null;
/** Affichage pour les emails et notifications : « 1 129,900 DT ». */
export const displayMoney = (value: Prisma.Decimal) => {
  const [int = '0', dec] = value.toFixed(3).split('.');
  return `${int.replace(/\B(?=(\d{3})+$)/g, '\u00a0')},${dec}\u00a0DT`;
};
