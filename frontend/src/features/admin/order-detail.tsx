'use client';

import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { AdminPage, Panel } from '@/components/admin/admin-page';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Field } from '@/components/shared/field';
import { StatusBadge } from '@/components/shared/order-status';
import { DeliveryAddress, OrderItems, Totals } from '@/components/shared/order-summary';
import { ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useApi } from '@/hooks/use-api';
import { api, ApiError } from '@/lib/api/client';
import { formatDateTime, formatPrice, STATUS_LABEL } from '@/lib/format';
import type { AdminOrder, OrderStatus } from '@/types/api';

const back = { href: '/admin/commandes', label: 'Commandes' };

const ACTIONS: Record<Exclude<OrderStatus, 'PENDING'>, { button: string; title: string; text: (o: AdminOrder) => string; done: string }> = {
  CONFIRMED: { button: 'Confirmer la commande', title: 'Confirmer la commande ?', text: () => 'Le client est prévenu que sa commande est acceptée.', done: 'Commande confirmée' },
  PROCESSING: { button: 'Passer en préparation', title: 'Passer en préparation ?', text: () => 'Le client voit que son colis est en cours de préparation.', done: 'Commande en préparation' },
  SHIPPED: { button: 'Marquer comme expédiée', title: 'Marquer comme expédiée ?', text: (o) => `Le client est prévenu et doit préparer ${formatPrice(o.total)} en espèces.`, done: 'Commande expédiée' },
  DELIVERED: { button: 'Marquer comme livrée', title: 'Marquer comme livrée ?', text: (o) => `Vous confirmez que le colis est remis et que ${formatPrice(o.total)} ont été encaissés. Le client pourra donner son avis.`, done: 'Commande livrée' },
  CANCELLED: { button: 'Annuler la commande', title: 'Annuler la commande ?', text: () => 'Les articles reviennent en stock et le client est prévenu. Une commande annulée ne peut pas être rouverte.', done: 'Commande annulée' },
};

export function AdminOrderDetail({ id }: { id: string }) {
  const { data: order, error, reload } = useApi<AdminOrder>(`/admin/orders/${id}`);
  if (error) {
    return (
      <AdminPage title="Commande" back={back}>
        <ErrorState message={error} onRetry={reload} />
      </AdminPage>
    );
  }
  if (!order) return <Skeleton className="h-96 bg-white" />;

  const forward = order.allowedTransitions.filter((s) => s !== 'CANCELLED');
  return (
    <AdminPage
      back={back}
      title={
        <>
          Commande {order.number} <StatusBadge status={order.status} />
        </>
      }
      actions={
        <>
          {order.allowedTransitions.includes('CANCELLED') && <StatusAction order={order} status="CANCELLED" onDone={reload} />}
          {forward.map((s) => (
            <StatusAction key={s} order={order} status={s} onDone={reload} />
          ))}
        </>
      }
    >
      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <div className="grid content-start gap-4">
          <Panel title="Articles">
            <OrderItems items={order.items} />
            <div className="ml-auto max-w-sm border-t pt-4">
              <Totals subtotal={order.subtotal} shippingFee={order.shippingFee} total={order.total} totalLabel={order.status === 'DELIVERED' ? 'Encaissé' : order.status === 'CANCELLED' ? 'Total annulé' : 'À encaisser'} />
            </div>
          </Panel>
          <Panel title="Historique">
            <ol className="divide-y">
              {[...order.history].reverse().map((h) => (
                <li key={h.status + h.createdAt} className="grid gap-1 py-3 sm:grid-cols-[9rem_1fr_auto] sm:gap-4">
                  <span>
                    <StatusBadge status={h.status} />
                  </span>
                  <span>
                    {h.changedBy ? `Par ${h.changedBy}` : 'Commande passée par le client'}
                    {h.note && <span className="block text-muted-foreground">{h.note}</span>}
                  </span>
                  <time dateTime={h.createdAt} className="text-muted-foreground tabular-nums">
                    {formatDateTime(h.createdAt)}
                  </time>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
        <div className="grid content-start gap-4">
          <Panel title="Livraison">
            <DeliveryAddress order={order} />
            {order.note && <p className="mt-3 bg-mist p-3">Consigne : {order.note}</p>}
          </Panel>
          <Panel title="Client">
            {order.userId ? (
              <Link href={`/admin/clients/${order.userId}`} className="text-navy underline underline-offset-4">
                Voir la fiche client
              </Link>
            ) : (
              <p className="text-muted-foreground">Commande passée sans compte.</p>
            )}
            <p className="mt-3 text-muted-foreground">Passée le {formatDateTime(order.createdAt)}. Paiement en espèces à la livraison.</p>
          </Panel>
        </div>
      </div>
    </AdminPage>
  );
}

function StatusAction({ order, status, onDone }: { order: AdminOrder; status: OrderStatus; onDone: () => void }) {
  const [note, setNote] = useState('');
  if (status === 'PENDING') return null;
  const action = ACTIONS[status];
  const cancel = status === 'CANCELLED';
  return (
    <ConfirmDialog
      trigger={<Button variant={cancel ? 'outline' : 'default'}>{action.button}</Button>}
      title={action.title}
      description={action.text(order)}
      confirmLabel={action.button}
      destructive={cancel}
      onConfirm={async () => {
        try {
          await api(`/admin/orders/${order.id}/status`, { method: 'PATCH', body: { status, note } });
          toast.success(action.done);
          setNote('');
          onDone();
        } catch (error) {
          // Un collègue a changé l'étape entre-temps : on affiche l'état réel.
          if (error instanceof ApiError && error.status === 409) onDone();
          throw error;
        }
      }}
    >
      <Field label={cancel ? 'Motif, visible par le client' : 'Note interne'} optional>
        <Textarea rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <p className="sr-only">Étape actuelle : {STATUS_LABEL[order.status]}</p>
    </ConfirmDialog>
  );
}
