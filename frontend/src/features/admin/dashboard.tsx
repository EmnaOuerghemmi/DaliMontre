'use client';

import Image from 'next/image';
import Link from 'next/link';
import { AdminPage, Panel } from '@/components/admin/admin-page';
import { StatusBadge } from '@/components/shared/order-status';
import { ErrorState } from '@/components/shared/states';
import { Skeleton } from '@/components/ui/skeleton';
import { useApi } from '@/hooks/use-api';
import { formatDateTime, formatPrice, plural, STATUS_LABEL } from '@/lib/format';
import type { DashboardOverview } from '@/types/admin';
import type { OrderStatus } from '@/types/api';
import { SalesCharts } from './sales-charts';

export function Dashboard() {
  const { data, error, reload } = useApi<DashboardOverview>('/admin/dashboard');
  return (
    <AdminPage title="Tableau de bord">
      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32 bg-white" />
          ))}
        </div>
      ) : (
        <Overview data={data} />
      )}
    </AdminPage>
  );
}

const STATUSES = Object.keys(STATUS_LABEL) as OrderStatus[];

function Overview({ data: d }: { data: DashboardOverview }) {
  const todo = [
    { count: d.orders.byStatus.PENDING ?? 0, text: (n: number) => `${plural(n, 'commande')} à confirmer`, href: '/admin/commandes?status=PENDING' },
    { count: d.products.outOfStock, text: (n: number) => `${plural(n, 'produit épuisé', 'produits épuisés')}`, href: '/admin/produits?stock=out' },
    { count: d.products.lowStock, text: (n: number) => `${plural(n, 'produit')} bientôt ${n > 1 ? 'épuisés' : 'épuisé'}`, href: '/admin/produits?stock=low' },
    { count: d.pendingReports, text: (n: number) => `${plural(n, 'signalement')} à examiner`, href: '/admin/communaute?onglet=signalements' },
  ].filter((t) => t.count > 0);

  return (
    <div className="grid gap-4">
      {todo.length > 0 && (
        <Panel title="À traiter">
          <ul className="flex flex-wrap gap-2">
            {todo.map((t) => (
              <li key={t.href}>
                <Link href={t.href} className="inline-flex h-10 items-center rounded-md border-l-4 border-orange bg-mist px-4 text-navy tabular-nums hover:bg-border">
                  {t.text(t.count)}
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <dl className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4 max-sm:*:first:col-span-2 max-sm:*:last:col-span-2">
        <Stat label="Chiffre d’affaires confirmé" value={formatPrice(d.revenue.confirmed)} hint={`dont ${formatPrice(d.revenue.delivered)} livrés et payés`} />
        <Stat label="Commandes" value={d.orders.total} hint={plural(d.orders.byStatus.CANCELLED ?? 0, 'annulée')} href="/admin/commandes" />
        <Stat label="Clients inscrits" value={d.customers} hint="Hors commandes sans compte" href="/admin/clients" />
        <Stat label="Produits" value={d.products.total} hint={plural(d.products.outOfStock, 'épuisé')} href="/admin/produits" />
      </dl>
      <SalesCharts />
      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Panel
          title="Dernières commandes"
          actions={
            <Link href="/admin/commandes" className="text-navy underline underline-offset-4">
              Toutes
            </Link>
          }
        >
          {d.latestOrders.length ? (
            <ul className="divide-y">
              {d.latestOrders.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/commandes/${o.id}`} className="-mx-2 grid grid-cols-[1fr_auto] items-center gap-x-4 rounded-md px-2 py-3 hover:bg-mist sm:grid-cols-[1fr_8rem_8rem]">
                    <span>
                      <span className="font-medium text-navy">
                        {o.firstName} {o.lastName}
                      </span>
                      <span className="block text-sm text-muted-foreground">
                        {o.number}, {o.governorate}, {formatDateTime(o.createdAt)}
                      </span>
                    </span>
                    <span className="grid justify-items-end gap-1 sm:contents">
                      <span>
                        <StatusBadge status={o.status} />
                      </span>
                      <span className="text-right font-medium tabular-nums">{formatPrice(o.total)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-muted-foreground">Aucune commande pour le moment.</p>
          )}
        </Panel>
        <div className="grid content-start gap-4">
          <Panel title="Commandes par étape">
            <ul className="grid gap-1">
              {STATUSES.map((s) => (
                <li key={s}>
                  <Link href={`/admin/commandes?status=${s}`} className="flex items-center justify-between rounded-md py-1 hover:bg-mist">
                    <StatusBadge status={s} />
                    <span className="font-medium tabular-nums">{d.orders.byStatus[s] ?? 0}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Produits les plus vendus">
            {d.topProducts.length ? (
              <ol className="grid gap-3">
                {d.topProducts.map((p) => (
                  <li key={p.id} className="flex items-center gap-3">
                    <span className="relative size-12 shrink-0 overflow-hidden rounded-sm bg-mist">{p.image && <Image src={p.image} alt="" fill sizes="48px" className="object-cover" />}</span>
                    <Link href={`/admin/produits/${p.id}`} className="min-w-0 flex-1 truncate text-navy hover:underline">
                      {p.name}
                    </Link>
                    <span className="text-right text-sm tabular-nums">
                      {plural(p.quantity, 'vendu')}
                      <span className="block text-muted-foreground">{formatPrice(p.revenue)}</span>
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-muted-foreground">Le classement se remplit dès la première commande confirmée.</p>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, hint, href }: { label: string; value: string | number; hint: string; href?: string }) {
  return (
    <div className="relative min-w-0 rounded-lg bg-white p-4 sm:p-5">
      <dt className="text-muted-foreground">
        {href ? (
          <Link href={href} className="after:absolute after:inset-0 hover:underline">
            {label}
          </Link>
        ) : (
          label
        )}
      </dt>
      <dd className="mt-2 font-display text-3xl text-navy">{value}</dd>
      <dd className="mt-1 text-sm text-muted-foreground">{hint}</dd>
    </div>
  );
}
