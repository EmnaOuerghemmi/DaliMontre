'use client';

import { Star } from 'lucide-react';
import Link from 'next/link';
import { AdminPage, Tag } from '@/components/admin/admin-page';
import { DataTable } from '@/components/admin/data-table';
import { SearchFilter, SelectFilter } from '@/components/admin/filters';
import { Rating } from '@/components/shared/rating';
import { useApi } from '@/hooks/use-api';
import { useQueryState } from '@/hooks/use-query-state';
import { formatDate } from '@/lib/format';
import type { AdminReview } from '@/types/admin';
import type { Paginated } from '@/types/api';
import { ModerationActions } from './moderation-actions';

export function AdminReviews() {
  const { get, set, toApi } = useQueryState();
  const result = useApi<Paginated<AdminReview>>(`/admin/reviews?${toApi(['q', 'rating', 'hidden', 'page'], { limit: '20' })}`);
  return (
    <AdminPage title="Avis">
      <DataTable
        result={result}
        unit={['avis', 'avis']}
        onPage={(page) => set({ page: String(page) })}
        filters={
          <>
            <SearchFilter value={get('q')} onChange={(q) => set({ q })} placeholder="Produit, texte ou email du client" />
            <SelectFilter label="Note" allLabel="Toutes les notes" value={get('rating')} options={['5', '4', '3', '2', '1'].map((n) => [n, `${n} sur 5`] as const)} onChange={(rating) => set({ rating })} />
            <SelectFilter label="Affichage" allLabel="Visibles et masqués" value={get('hidden')} options={[['false', 'Visibles'], ['true', 'Masqués']]} onChange={(hidden) => set({ hidden })} className="w-52" />
          </>
        }
        empty={{ icon: Star, title: 'Aucun avis', text: 'Seuls les clients livrés peuvent évaluer un article.' }}
        columns={[
          {
            header: 'Avis',
            className: 'min-w-60 whitespace-normal',
            cell: (r) => (
              <>
                <Rating value={r.rating} size={14} />
                <p className="mt-1 max-w-prose whitespace-pre-line">{r.comment}</p>
              </>
            ),
          },
          {
            header: 'Produit',
            className: 'whitespace-normal',
            cell: (r) => (
              <Link href={`/admin/produits/${r.product.id}`} className="text-navy underline underline-offset-4">
                {r.product.name}
              </Link>
            ),
          },
          {
            header: 'Client',
            cell: (r) => (
              <>
                <Link href={`/admin/clients/${r.user.id}`} className="text-navy underline underline-offset-4">
                  {r.user.firstName} {r.user.lastName}
                </Link>
                <span className="block text-sm text-muted-foreground">{formatDate(r.createdAt)}</span>
              </>
            ),
          },
          { header: 'Affichage', cell: (r) => (r.isHidden ? <Tag tone="bad">Masqué</Tag> : <Tag tone="good">Visible</Tag>) },
          { header: 'Actions', align: 'right', card: 'full', cell: (r) => <ModerationActions path={`/admin/reviews/${r.id}`} isHidden={r.isHidden} what="cet avis" onChange={result.reload} /> },
        ]}
      />
    </AdminPage>
  );
}
