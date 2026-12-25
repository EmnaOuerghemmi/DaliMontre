import { DeliveryAddress, OrderItems, Totals } from '@/components/shared/order-summary';
import { OrderTimeline } from '@/components/shared/order-status';
import type { Order } from '@/types/api';

/** Détail d'une commande, partagé par le compte, le suivi sans compte et la confirmation. */
export function OrderView({ order }: { order: Order }) {
  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_22rem]">
      <div className="grid content-start gap-10">
        <section>
          <h2 className="mb-5 text-2xl">Suivi</h2>
          <OrderTimeline history={order.history} />
        </section>
        <section>
          <h2 className="mb-5 text-2xl">Articles</h2>
          <OrderItems items={order.items} />
        </section>
      </div>
      <div className="grid h-fit gap-8 bg-mist p-6">
        <section>
          <h2 className="mb-3 text-xl">Montant</h2>
          <Totals subtotal={order.subtotal} shippingFee={order.shippingFee} total={order.total} />
          <p className="mt-3 text-muted-foreground">{order.status === 'DELIVERED' ? 'Payé en espèces à la livraison.' : 'Paiement en espèces à la livraison.'}</p>
        </section>
        <section>
          <h2 className="mb-3 text-xl">Livraison</h2>
          <DeliveryAddress order={order} />
          {order.note && <p className="mt-3 text-muted-foreground">Consigne : {order.note}</p>}
        </section>
      </div>
    </div>
  );
}
