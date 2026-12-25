'use client';

import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';
import { StatusBadge } from '@/components/shared/order-status';
import { ErrorState } from '@/components/shared/states';
import { Skeleton } from '@/components/ui/skeleton';
import { useApi } from '@/hooks/use-api';
import { formatDate } from '@/lib/format';
import { useNotifications } from '@/stores/notifications';
import type { Order } from '@/types/api';
import { OrderView } from './order-view';

export function MyOrder({ number }: { number: string }) {
  const { data: order, error, reload } = useApi<Order>(`/me/orders/${encodeURIComponent(number)}`);
  // Une notification reçue pendant la consultation signale un changement d'étape.
  const latest = useNotifications((s) => s.items[0]?.id);
  useEffect(() => {
    if (latest) reload();
  }, [latest, reload]);

  return (
    <>
      <Link href="/compte/commandes" className="mb-6 inline-flex items-center gap-1 text-navy hover:underline">
        <ChevronLeft className="size-4" /> Mes commandes
      </Link>
      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !order ? (
        <Skeleton className="h-96" />
      ) : (
        <>
          <div className="mb-10 flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="text-4xl leading-none">Commande {order.number}</h1>
            <StatusBadge status={order.status} />
            <p className="w-full text-muted-foreground">Passée le {formatDate(order.createdAt)}</p>
          </div>
          <OrderView order={order} />
        </>
      )}
    </>
  );
}
