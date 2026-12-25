import type { Order, OrderItem, OrderStatus } from '@prisma/client';
import { displayMoney } from '../../../common/money';
import { type EmailContent, escapeHtml } from './layout';

export type OrderWithItems = Order & { items: OrderItem[] };

interface StatusCopy {
  emailType: string;
  subject: (n: string) => string;
  title: string;
  text: string;
  notification: string;
}

/** Textes de chaque étape, partagés par l'email et la notification. */
export const ORDER_COPY: Record<OrderStatus, StatusCopy> = {
  PENDING: {
    emailType: 'ORDER_RECEIVED',
    subject: (n) => `Commande ${n} reçue`,
    title: 'Nous avons reçu votre commande',
    text: 'Nous la vérifions et vous écrivons dès qu’elle est confirmée. Nous pouvons vous appeler pour valider la livraison.',
    notification: 'Commande reçue',
  },
  CONFIRMED: {
    emailType: 'ORDER_CONFIRMED',
    subject: (n) => `Commande ${n} confirmée`,
    title: 'Votre commande est confirmée',
    text: 'Les articles vous sont réservés. Prochaine étape : la préparation du colis.',
    notification: 'Commande confirmée',
  },
  PROCESSING: {
    emailType: 'ORDER_PROCESSING',
    subject: (n) => `Commande ${n} en préparation`,
    title: 'Votre commande est en préparation',
    text: 'Nous contrôlons et emballons vos articles avant de les remettre au transporteur.',
    notification: 'Commande en préparation',
  },
  SHIPPED: {
    emailType: 'ORDER_SHIPPED',
    subject: (n) => `Commande ${n} expédiée`,
    title: 'Votre colis est en route',
    text: 'Le transporteur vous appellera avant de passer. Préparez le montant de la commande en espèces.',
    notification: 'Commande expédiée',
  },
  DELIVERED: {
    emailType: 'ORDER_DELIVERED',
    subject: (n) => `Commande ${n} livrée`,
    title: 'Votre commande est livrée',
    text: 'Merci pour votre achat. Vous pouvez maintenant donner votre avis sur les articles depuis votre compte.',
    notification: 'Commande livrée',
  },
  CANCELLED: {
    emailType: 'ORDER_CANCELLED',
    subject: (n) => `Commande ${n} annulée`,
    title: 'Votre commande est annulée',
    text: 'Aucun montant ne vous sera demandé. Contactez-nous si vous pensez qu’il s’agit d’une erreur.',
    notification: 'Commande annulée',
  },
};

export function orderEmail(order: OrderWithItems, status: OrderStatus, url: string, note: string | null): EmailContent {
  const cell = 'padding:10px 0;border-bottom:1px solid #DDE3EE;font-size:15px;color:#101C35';
  const rows = order.items
    .map(
      (i) =>
        `<tr><td style="${cell}">${escapeHtml(i.name)}${i.variantName ? `, ${escapeHtml(i.variantName)}` : ''}<br><span style="color:#263957;font-size:13px">Quantité : ${i.quantity}</span></td><td align="right" style="${cell};white-space:nowrap">${displayMoney(i.lineTotal)}</td></tr>`,
    )
    .join('');
  const line = (label: string, value: string, strong = false) =>
    `<tr><td style="padding:8px 0 0;font-size:15px;color:#263957">${label}</td><td align="right" style="padding:8px 0 0;font-size:${strong ? 18 : 15}px;color:#101C35;${strong ? 'font-weight:600' : ''}">${value}</td></tr>`;
  const copy = ORDER_COPY[status];
  return {
    title: copy.title,
    paragraphs: [`Bonjour ${order.firstName},`, copy.text, ...(note && status === 'CANCELLED' ? [`Motif : ${note}`] : [])],
    blockHtml: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0">
<tr><td colspan="2" style="padding-bottom:6px;font-size:15px;color:#101C35">Commande <strong>${escapeHtml(order.number)}</strong></td></tr>
${rows}
${line('Sous-total', displayMoney(order.subtotal))}
${line('Livraison', order.shippingFee.isZero() ? 'Offerte' : displayMoney(order.shippingFee))}
${line(status === 'CANCELLED' ? 'Total' : 'À payer à la livraison', displayMoney(order.total), true)}
</table>
<p style="margin:20px 0 0;font-size:15px;line-height:1.6;color:#263957">Livraison : ${escapeHtml(`${order.firstName} ${order.lastName}, ${order.addressLine}, ${order.postalCode ? `${order.postalCode} ` : ''}${order.city}, ${order.governorate}`)}</p>`,
    button: { label: 'Suivre ma commande', url },
  };
}
