import type { Gender, OrderStatus } from '@/types/api';

/** « 1129.900 » devient « 1 129,900 DT ». Travaille sur la chaîne pour ne jamais arrondir. */
export function formatPrice(value: string): string {
  const [int = '0', dec = '000'] = value.split('.');
  return `${int.replace(/\B(?=(\d{3})+$)/g, '\u202f')},${dec.padEnd(3, '0')}\u00a0DT`;
}

const TZ = 'Africa/Tunis';
const dateFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ });
const dateTimeFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: TZ });
export const formatDate = (iso: string) => dateFormat.format(new Date(iso));
export const formatDateTime = (iso: string) => dateTimeFormat.format(new Date(iso));

const relative = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' });
export function formatRelative(iso: string): string {
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000;
  const abs = Math.abs(seconds);
  if (abs < 60) return "à l'instant";
  if (abs < 3600) return relative.format(Math.round(seconds / 60), 'minute');
  if (abs < 86_400) return relative.format(Math.round(seconds / 3600), 'hour');
  if (abs < 7 * 86_400) return relative.format(Math.round(seconds / 86_400), 'day');
  return formatDate(iso);
}

export const formatPhone = (phone: string) => phone.replace(/^\+216(\d{2})(\d{3})(\d{3})$/, '+216 $1 $2 $3');
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;
export const discountPercent = (price: string, sale: string) => Math.round((1 - Number(sale) / Number(price)) * 100);

export const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: 'En attente',
  CONFIRMED: 'Confirmée',
  PROCESSING: 'En préparation',
  SHIPPED: 'Expédiée',
  DELIVERED: 'Livrée',
  CANCELLED: 'Annulée',
};
export const GENDER_LABEL: Record<Gender, string> = { WOMEN: 'Femme', MEN: 'Homme', UNISEX: 'Unisexe' };
