'use client';

import { Package } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Pagination } from '@/components/shared/pagination';
import { StatusBadge } from '@/components/shared/order-status';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useApi } from '@/hooks/use-api';
import { formatDate, formatPrice, plural } from '@/lib/format';
import type { Order, Paginated } from '@/types/api';

export function MyOrders({ limit = 10, paginated = true }: { limit?: number; paginated?: boolean }) {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi<Paginated<Order>>(`/me/orders?limit=${limit}&page=${page}`);
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) {
    return (
      <div className="grid gap-4">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-36" />
        ))}
      </div>
    );
  }
  if (!data.items.length) {
    return (
      <EmptyState
        icon={Package}
        title="Aucune commande"
        className="py-6"
        action={
          <Button asChild>
            <Link href="/catalogue">Voir le catalogue</Link>
          </Button>
        }
      >
        Vos commandes et leur avancement apparaîtront ici.
      </EmptyState>
    );
  }
  return (
    <>
      <ul className={loading ? 'opacity-50' : undefined}>
        {data.items.map((o) => (
          <li key={o.id} className="relative border-t py-6 last:border-b hover:bg-mist/60" data-testid="order-row">
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
              <div>
                <Link href={`/compte/commandes/${o.number}`} className="text-lg font-medium text-navy after:absolute after:inset-0">
                  Commande {o.number}
                </Link>
                <p className="text-muted-foreground tabular-nums">
                  Passée le {formatDate(o.createdAt)}, {plural(o.items.reduce((n, i) => n + i.quantity, 0), 'article')}
                </p>
              </div>
              <div className="text-right max-sm:flex max-sm:w-full max-sm:items-center max-sm:justify-between">
                <StatusBadge status={o.status} />
                <p className="mt-1 font-semibold text-navy tabular-nums max-sm:mt-0">{formatPrice(o.total)}</p>
              </div>
            </div>
            <ul className="mt-4 flex gap-2">
              {o.items.slice(0, 5).map((i) => (
                <li key={i.id} className="relative size-16 overflow-hidden bg-mist">
                  {i.imageUrl && <Image src={i.imageUrl} alt={i.name} fill sizes="64px" className="object-cover" />}
                </li>
              ))}
              {o.items.length > 5 && <li className="grid size-16 place-items-center bg-mist text-muted-foreground">+{o.items.length - 5}</li>}
            </ul>
          </li>
        ))}
      </ul>
      {paginated && <Pagination className="mt-8" page={page} totalPages={data.meta.totalPages} onPage={setPage} />}
    </>
  );
}
