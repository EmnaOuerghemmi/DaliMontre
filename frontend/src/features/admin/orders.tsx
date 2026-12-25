'use client';

import { ShoppingCart } from 'lucide-react';
import Link from 'next/link';
import { AdminPage } from '@/components/admin/admin-page';
import { DataTable } from '@/components/admin/data-table';
import { SearchFilter, SelectFilter } from '@/components/admin/filters';
import { StatusBadge } from '@/components/shared/order-status';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useApi } from '@/hooks/use-api';
import { useQueryState } from '@/hooks/use-query-state';
import { formatDateTime, formatPhone, formatPrice, STATUS_LABEL } from '@/lib/format';
import type { AdminOrder, Paginated } from '@/types/api';

const FILTERS = ['q', 'status', 'from', 'to'];

export function AdminOrders() {
  const { get, set, toApi } = useQueryState();
  const result = useApi<Paginated<AdminOrder>>(`/admin/orders?${toApi([...FILTERS, 'page'], { limit: '20' })}`);
  const filtered = FILTERS.some(get);
  const reset = () => set(Object.fromEntries(FILTERS.map((f) => [f, undefined])));
  return (
    <AdminPage title="Commandes">
      <DataTable
        result={result}
        unit={['commande']}
        onPage={(page) => set({ page: String(page) })}
        filters={
          <>
            <SearchFilter key={get('q') ? 'q' : 'vide'} value={get('q')} onChange={(q) => set({ q })} placeholder="Numéro, nom, email ou téléphone" />
            <SelectFilter label="Étape" allLabel="Toutes les étapes" value={get('status')} options={Object.entries(STATUS_LABEL)} onChange={(status) => set({ status })} />
            <div className="grid gap-2 min-[360px]:grid-cols-2 sm:contents">
              <DateFilter label="Du" value={get('from')} max={get('to')} onChange={(from) => set({ from })} />
              <DateFilter label="Au" value={get('to')} min={get('from')} onChange={(to) => set({ to })} />
            </div>
            {filtered && (
              <Button variant="ghost" onClick={reset}>
                Réinitialiser
              </Button>
            )}
          </>
        }
        empty={{ icon: ShoppingCart, title: filtered ? 'Aucune commande ne correspond' : 'Aucune commande', text: filtered ? 'Modifiez ou réinitialisez les filtres.' : 'Les commandes de la boutique arriveront ici.' }}
        columns={[
          {
            header: 'Commande',
            cell: (o) => (
              <Link href={`/admin/commandes/${o.id}`} className="font-medium text-navy underline underline-offset-4">
                {o.number}
              </Link>
            ),
          },
          {
            header: 'Client',
            cell: (o) => (
              <>
                {o.firstName} {o.lastName}
                <span className="block text-sm text-muted-foreground">{formatPhone(o.phone)}</span>
              </>
            ),
          },
          { header: 'Gouvernorat', cell: (o) => o.governorate },
          { header: 'Date', cell: (o) => <span className="tabular-nums">{formatDateTime(o.createdAt)}</span> },
          { header: 'Étape', cell: (o) => <StatusBadge status={o.status} /> },
          { header: 'Total', align: 'right', cell: (o) => <span className="font-medium tabular-nums">{formatPrice(o.total)}</span> },
        ]}
      />
    </AdminPage>
  );
}

const DateFilter = ({ label, value, onChange, ...limits }: { label: string; value: string; min?: string; max?: string; onChange: (value: string) => void }) => (
  <label className="grid gap-1 text-muted-foreground sm:flex sm:items-center sm:gap-2">
    {label}
    <Input type="date" value={value} onChange={(e) => onChange(e.target.value)} min={limits.min || undefined} max={limits.max || undefined} className="min-w-0 text-foreground sm:w-40" />
  </label>
);
