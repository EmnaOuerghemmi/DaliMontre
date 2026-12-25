'use client';

import Link from 'next/link';
import { ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { OrderView } from '@/features/orders/order-view';
import { useApi } from '@/hooks/use-api';
import { useAuth } from '@/stores/auth';
import { useLastOrder } from '@/stores/last-order';
import type { Order } from '@/types/api';

export function Confirmation({ number }: { number: string }) {
  const { user, ready } = useAuth();
  const last = useLastOrder((s) => s.order);
  const known = last?.number === number ? last : null;
  // Après un rechargement, seul un client connecté peut relire sa commande sans ressaisir son email.
  const fetched = useApi<Order>(!known && user ? `/me/orders/${encodeURIComponent(number)}` : null);
  const order = known ?? fetched.data;

  if (!order && (!ready || fetched.loading)) return <Skeleton className="h-96" />;
  if (fetched.error) return <ErrorState message={fetched.error} onRetry={fetched.reload} />;

  return (
    <>
      <h1 className="text-[clamp(2.25rem,1.6rem+2.4vw,3.5rem)] leading-none">{order ? `Merci ${order.firstName}` : 'Commande enregistrée'}</h1>
      <p className="mt-4 max-w-2xl text-lg">
        Votre commande <strong data-testid="order-number">{number}</strong> est enregistrée. Nous vous appelons pour la confirmer avant de l’expédier. Notez son numéro : il permet de la suivre avec votre email.
      </p>
      <div className="mt-6 mb-12 flex flex-wrap gap-3">
        <Button asChild>
          <Link href={user ? `/compte/commandes/${number}` : '/suivi-commande'}>Suivre ma commande</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/catalogue">Continuer mes achats</Link>
        </Button>
      </div>
      {order && <OrderView order={order} />}
    </>
  );
}
