'use client';

import { useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Panel } from '@/components/admin/admin-page';
import { ErrorState } from '@/components/shared/states';
import { Skeleton } from '@/components/ui/skeleton';
import { useApi } from '@/hooks/use-api';
import { formatPrice, plural } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { SalesPoint } from '@/types/admin';

const PERIODS = [
  ['7d', '7 jours'],
  ['30d', '30 jours'],
  ['12m', '12 mois'],
] as const;
type Period = (typeof PERIODS)[number][0];

const INK = '#4a5a76';
const SERIES = '#263957';
const GRID = '#e6eaf2';
const axis = { tickLine: false, axisLine: false, tick: { fill: INK, fontSize: 13 } } as const;

/** La date reçue est un jour ou un mois de Tunis, sans fuseau : on la lit et l'affiche en UTC. */
const label = (date: string, period: Period, long = false) =>
  new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', ...(period === '12m' ? { month: long ? 'long' : 'short', year: long ? 'numeric' : undefined } : { day: 'numeric', month: long ? 'long' : 'short' }) }).format(new Date(date));

export function SalesCharts() {
  const [period, setPeriod] = useState<Period>('30d');
  const [asTable, setAsTable] = useState(false);
  const { data, error, loading, reload } = useApi<SalesPoint[]>(`/admin/dashboard/sales?period=${period}`);
  const points = data?.map((p) => ({ ...p, amount: Number(p.revenue) }));
  const tooltip = (value: (p: SalesPoint) => string) =>
    function ChartTooltip({ active, payload }: { active?: boolean; payload?: readonly { payload?: unknown }[] }) {
      const point = payload?.[0]?.payload as SalesPoint | undefined;
      if (!active || !point) return null;
      return (
        <div className="rounded-md bg-navy px-3 py-2 text-sm text-white">
          <p className="text-white/75">{label(point.date, period, true)}</p>
          <p className="font-medium tabular-nums">{value(point)}</p>
        </div>
      );
    };

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Période" className="flex rounded-md bg-white p-1">
          {PERIODS.map(([value, text]) => (
            <button key={value} type="button" aria-pressed={period === value} onClick={() => setPeriod(value)} className={cn('h-9 rounded-sm px-4 text-navy', period === value ? 'bg-navy text-white' : 'hover:bg-mist')}>
              {text}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setAsTable((v) => !v)} className="h-9 px-2 text-navy underline underline-offset-4">
          {asTable ? 'Voir les graphiques' : 'Voir les chiffres'}
        </button>
      </div>
      {error ? (
        <Panel>
          <ErrorState message={error} onRetry={reload} />
        </Panel>
      ) : !points ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <Skeleton className="h-80 bg-white" />
          <Skeleton className="h-80 bg-white" />
        </div>
      ) : !points.some((p) => p.orders > 0) ? (
        <Panel title="Ventes">
          <p className="py-10 text-center text-muted-foreground">Aucune commande sur cette période.</p>
        </Panel>
      ) : asTable ? (
        <Panel title="Ventes par période">
          <table className="w-full tabular-nums">
            <thead className="text-left text-muted-foreground">
              <tr className="[&>th]:py-2 [&>th]:font-normal">
                <th>Date</th>
                <th className="text-right">Commandes</th>
                <th className="text-right">Chiffre d’affaires</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {points.map((p) => (
                <tr key={p.date} className="[&>td]:py-2">
                  <td>{label(p.date, period, true)}</td>
                  <td className="text-right">{p.orders}</td>
                  <td className="text-right">{formatPrice(p.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      ) : (
        <div className={cn('grid gap-4 xl:grid-cols-2', loading && 'opacity-50')}>
          <Panel title="Chiffre d’affaires (DT)">
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis dataKey="date" tickFormatter={(d: string) => label(d, period)} minTickGap={28} {...axis} />
                <YAxis width={56} tickFormatter={(v: number) => v.toLocaleString('fr-FR')} {...axis} />
                <Tooltip cursor={{ stroke: INK, strokeWidth: 1 }} content={tooltip((p) => formatPrice(p.revenue))} />
                <Area dataKey="amount" type="linear" stroke={SERIES} strokeWidth={2} fill={SERIES} fillOpacity={0.08} activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </Panel>
          <Panel title="Commandes, hors annulées">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap={period === '30d' ? 2 : '25%'}>
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis dataKey="date" tickFormatter={(d: string) => label(d, period)} minTickGap={28} {...axis} />
                <YAxis width={40} allowDecimals={false} {...axis} />
                <Tooltip cursor={{ fill: GRID }} content={tooltip((p) => plural(p.orders, 'commande'))} />
                <Bar dataKey="orders" fill={SERIES} radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </Panel>
        </div>
      )}
    </div>
  );
}
