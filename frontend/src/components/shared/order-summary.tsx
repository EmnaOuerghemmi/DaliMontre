import Image from 'next/image';
import Link from 'next/link';
import { formatPhone, formatPrice } from '@/lib/format';
import type { Order } from '@/types/api';

export function OrderItems({ items }: { items: Order['items'] }) {
  return (
    <ul className="divide-y">
      {items.map((i) => (
        <li key={i.id} className="flex gap-4 py-4 first:pt-0">
          <div className="relative size-20 shrink-0 overflow-hidden rounded-md bg-mist">{i.imageUrl && <Image src={i.imageUrl} alt="" fill sizes="80px" className="object-cover" />}</div>
          <div className="min-w-0 flex-1">
            <p className="font-medium text-navy">
              {i.slug ? (
                <Link href={`/produits/${i.slug}`} className="hover:underline">
                  {i.name}
                </Link>
              ) : (
                i.name
              )}
            </p>
            {i.variantName && <p className="text-sm text-muted-foreground">{i.variantName}</p>}
            <p className="text-sm text-muted-foreground tabular-nums">
              {i.quantity} × {formatPrice(i.unitPrice)}
            </p>
          </div>
          <p className="font-medium whitespace-nowrap tabular-nums">{formatPrice(i.lineTotal)}</p>
        </li>
      ))}
    </ul>
  );
}

export function Totals({ subtotal, shippingFee, total, totalLabel = 'Total' }: { subtotal: string; shippingFee: string; total: string; totalLabel?: string }) {
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-y-2 tabular-nums">
      <dt className="text-muted-foreground">Sous-total</dt>
      <dd className="text-right">{formatPrice(subtotal)}</dd>
      <dt className="text-muted-foreground">Livraison</dt>
      <dd className="text-right">{Number(shippingFee) === 0 ? 'Offerte' : formatPrice(shippingFee)}</dd>
      <dt className="border-t pt-3 text-lg font-medium text-navy">{totalLabel}</dt>
      <dd className="border-t pt-3 text-right text-lg font-semibold text-navy" data-testid="total">
        {formatPrice(total)}
      </dd>
    </dl>
  );
}

export function DeliveryAddress({ order }: { order: Order }) {
  return (
    <address className="not-italic">
      <p className="font-medium text-navy">
        {order.firstName} {order.lastName}
      </p>
      <p>{order.addressLine}</p>
      <p>
        {order.postalCode} {order.city}, {order.governorate}
      </p>
      <p className="mt-1">
        <a href={`tel:${order.phone}`} className="underline underline-offset-4">
          {formatPhone(order.phone)}
        </a>
      </p>
      <p className="break-all">{order.email}</p>
    </address>
  );
}
