'use client';

import { Users } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { AdminPage, Panel, Tag } from '@/components/admin/admin-page';
import { DataTable } from '@/components/admin/data-table';
import { SearchFilter, SelectFilter } from '@/components/admin/filters';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { StatusBadge } from '@/components/shared/order-status';
import { Pagination } from '@/components/shared/pagination';
import { ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useApi } from '@/hooks/use-api';
import { useQueryState } from '@/hooks/use-query-state';
import { api } from '@/lib/api/client';
import { formatDate, formatDateTime, formatPhone, formatPrice, plural } from '@/lib/format';
import type { Customer, CustomerDetail } from '@/types/admin';
import type { AdminOrder, Paginated } from '@/types/api';

export function AdminCustomers() {
  const { get, set, toApi } = useQueryState();
  const result = useApi<Paginated<Customer>>(`/admin/customers?${toApi(['q', 'active', 'page'], { limit: '20' })}`);
  return (
    <AdminPage title="Clients">
      <DataTable
        result={result}
        unit={['client']}
        onPage={(page) => set({ page: String(page) })}
        filters={
          <>
            <SearchFilter value={get('q')} onChange={(q) => set({ q })} placeholder="Nom, email ou téléphone" />
            <SelectFilter label="Accès" allLabel="Tous les comptes" value={get('active')} options={[['true', 'Actifs'], ['false', 'Désactivés']]} onChange={(active) => set({ active })} />
          </>
        }
        empty={{ icon: Users, title: 'Aucun client', text: 'Les personnes qui créent un compte apparaissent ici. Les commandes sans compte restent dans la page Commandes.' }}
        columns={[
          {
            header: 'Client',
            cell: (c) => (
              <>
                <Link href={`/admin/clients/${c.id}`} className="font-medium text-navy underline underline-offset-4">
                  {c.firstName} {c.lastName}
                </Link>
                <span className="block text-sm break-all text-muted-foreground">{c.email}</span>
              </>
            ),
          },
          { header: 'Téléphone', cell: (c) => (c.phone ? formatPhone(c.phone) : <span className="text-muted-foreground">Non renseigné</span>) },
          { header: 'Inscription', cell: (c) => formatDate(c.createdAt) },
          { header: 'Compte', cell: (c) => (c.isActive ? <Tag tone="good">Actif</Tag> : <Tag tone="bad">Désactivé</Tag>) },
          { header: 'Commandes', align: 'right', cell: (c) => <span className="tabular-nums">{c.orderCount}</span> },
          { header: 'Total des achats', align: 'right', cell: (c) => <span className="tabular-nums">{formatPrice(c.totalSpent)}</span> },
        ]}
      />
    </AdminPage>
  );
}

const back = { href: '/admin/clients', label: 'Clients' };

export function AdminCustomerDetail({ id }: { id: string }) {
  const { get, set } = useQueryState();
  const { data: c, error, reload } = useApi<CustomerDetail>(`/admin/customers/${id}`);
  const orders = useApi<Paginated<AdminOrder>>(`/admin/orders?userId=${id}&limit=10&page=${get('page') || 1}`);
  if (error) {
    return (
      <AdminPage title="Client" back={back}>
        <ErrorState message={error} onRetry={reload} />
      </AdminPage>
    );
  }
  if (!c) return <Skeleton className="h-96 bg-white" />;
  return (
    <AdminPage
      back={back}
      title={
        <>
          {c.firstName} {c.lastName} {!c.isActive && <Tag tone="bad">Compte désactivé</Tag>}
        </>
      }
      actions={
        <ConfirmDialog
          trigger={<Button variant="outline">{c.isActive ? 'Désactiver le compte' : 'Réactiver le compte'}</Button>}
          title={c.isActive ? 'Désactiver ce compte ?' : 'Réactiver ce compte ?'}
          description={c.isActive ? 'Le client est déconnecté partout et ne peut plus se connecter. Ses commandes sont conservées.' : 'Le client pourra se connecter à nouveau avec son mot de passe.'}
          confirmLabel={c.isActive ? 'Désactiver le compte' : 'Réactiver le compte'}
          destructive={c.isActive}
          onConfirm={async () => {
            await api(`/admin/customers/${id}/active`, { method: 'PATCH', body: { isActive: !c.isActive } });
            toast.success(c.isActive ? 'Compte désactivé' : 'Compte réactivé');
            reload();
          }}
        />
      }
    >
      <div className="grid gap-4 xl:grid-cols-[1fr_1.6fr]">
        <div className="grid content-start gap-4">
          <Panel title="Coordonnées">
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 [&_dd]:text-right [&_dd]:min-w-0 [&_dd]:break-all [&_dt]:text-muted-foreground">
              <dt>Email</dt>
              <dd>{c.email}</dd>
              <dt>Téléphone</dt>
              <dd>{c.phone ? formatPhone(c.phone) : 'Non renseigné'}</dd>
              <dt>Inscription</dt>
              <dd>{formatDate(c.createdAt)}</dd>
              <dt>Dernière connexion</dt>
              <dd>{c.lastLoginAt ? formatDateTime(c.lastLoginAt) : 'Jamais'}</dd>
            </dl>
          </Panel>
          <Panel title="Activité">
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 tabular-nums [&_dd]:text-right [&_dt]:text-muted-foreground">
              <dt>Commandes</dt>
              <dd>{c.orderCount}</dd>
              <dt>Annulées</dt>
              <dd>{c.cancelledCount}</dd>
              <dt>Total des achats</dt>
              <dd>{formatPrice(c.totalSpent)}</dd>
              <dt>Avis</dt>
              <dd>{c._count.reviews}</dd>
              <dt>Publications</dt>
              <dd>{c._count.posts}</dd>
            </dl>
          </Panel>
          <Panel title="Adresses">
            {c.addresses.length ? (
              <ul className="grid gap-4">
                {c.addresses.map((a) => (
                  <li key={a.id}>
                    {a.isDefault && <Tag>Par défaut</Tag>}
                    <p>
                      {a.firstName} {a.lastName}
                    </p>
                    <p>{a.line}</p>
                    <p>
                      {a.postalCode} {a.city}, {a.governorate}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">Aucune adresse enregistrée.</p>
            )}
          </Panel>
        </div>
        <Panel title="Historique des commandes" className="self-start">
          {!orders.data ? (
            <Skeleton className="h-40" />
          ) : !orders.data.items.length ? (
            <p className="text-muted-foreground">Ce client n’a pas encore commandé.</p>
          ) : (
            <>
              <ul className="divide-y">
                {orders.data.items.map((o) => (
                  <li key={o.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-3 sm:flex">
                    <Link href={`/admin/commandes/${o.id}`} className="font-medium text-navy underline underline-offset-4">
                      {o.number}
                    </Link>
                    <span className="text-muted-foreground max-sm:order-2">
                      {formatDate(o.createdAt)}, {plural(o.items.length, 'article')}
                    </span>
                    <span className="max-sm:order-3 sm:ml-auto">
                      <StatusBadge status={o.status} />
                    </span>
                    <span className="text-right sm:order-last sm:w-28 tabular-nums">{formatPrice(o.total)}</span>
                  </li>
                ))}
              </ul>
              <Pagination className="mt-4" page={orders.data.meta.page} totalPages={orders.data.meta.totalPages} onPage={(p) => set({ page: String(p) })} />
            </>
          )}
        </Panel>
      </div>
    </AdminPage>
  );
}
