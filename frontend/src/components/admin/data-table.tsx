import type { LucideIcon } from 'lucide-react';
import { Pagination } from '@/components/shared/pagination';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { plural } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Paginated } from '@/types/api';

export interface Column<T> {
  header: string;
  cell: (row: T) => React.ReactNode;
  align?: 'right';
  /** Place dans la fiche affichée sur petit écran : toute la largeur, ou coin supérieur droit pour des boutons icônes. */
  card?: 'full' | 'corner';
  className?: string;
}

interface Props<T> {
  columns: Column<T>[];
  result: { data: Paginated<T> | null; error: string | null; loading: boolean; reload: () => void };
  onPage: (page: number) => void;
  unit: [one: string, many?: string];
  filters?: React.ReactNode;
  empty: { icon: LucideIcon; title: string; text?: string; action?: React.ReactNode };
}

export function DataTable<T extends { id: string }>({ columns, result: { data, error, loading, reload }, onPage, unit, filters, empty }: Props<T>) {
  const cls = (c: Column<T>) => cn('px-4 py-3 align-middle @max-4xl:px-2.5 @max-4xl:first:pl-4 @max-4xl:last:pr-4 @max-4xl:whitespace-normal', c.align === 'right' && 'text-right', c.className);
  const card = (c: Column<T>, i: number) =>
    cn(
      '@max-2xl:block @max-2xl:min-w-0 @max-2xl:p-0 @max-2xl:text-left @max-2xl:first:pl-0 @max-2xl:last:pr-0',
      (i === 0 || c.card === 'full') && '@max-2xl:col-span-2',
      c.card === 'full' && '@max-2xl:[&>div]:justify-start',
      c.card === 'corner' && '@max-2xl:absolute @max-2xl:top-2.5 @max-2xl:right-2 @max-2xl:[&_:is(a,button)]:size-11',
      i === 0 && columns.some((x) => x.card === 'corner') && '@max-2xl:pr-22',
    );
  return (
    <section className="@container rounded-lg bg-white">
      {filters && <div className="grid gap-2 border-b p-4 sm:flex sm:flex-wrap">{filters}</div>}
      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data ? (
        <div className="grid gap-3 p-4" role="status" aria-label="Chargement">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      ) : !data.items.length ? (
        <EmptyState icon={empty.icon} title={empty.title} action={empty.action}>
          {empty.text}
        </EmptyState>
      ) : (
        <>
          {/* Les rôles sont écrits : `display: grid` ou `block` retire au tableau son sens pour les lecteurs d'écran. */}
          <Table role="table" className={cn('text-[.95rem] @max-2xl:block', loading && 'opacity-50')} aria-busy={loading}>
            <TableHeader role="rowgroup" className="@max-2xl:sr-only">
              <TableRow role="row">
                {columns.map((c) => (
                  <TableHead key={c.header} role="columnheader" className={cn(cls(c), 'h-11 py-0 font-normal text-muted-foreground')}>
                    {c.header}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody role="rowgroup" className="@max-2xl:block">
              {data.items.map((row) => (
                <TableRow key={row.id} role="row" data-testid="admin-row" className="@max-2xl:relative @max-2xl:grid @max-2xl:grid-cols-2 @max-2xl:gap-x-4 @max-2xl:gap-y-3 @max-2xl:p-4">
                  {columns.map((c, i) => {
                    const content = c.cell(row);
                    return (
                      <TableCell key={c.header} role="cell" className={cn(cls(c), card(c, i), !content && '@max-2xl:hidden')}>
                        {i > 0 && !c.card && (
                          <span className="mb-0.5 block text-sm text-muted-foreground @2xl:hidden" aria-hidden="true">
                            {c.header}
                          </span>
                        )}
                        {content}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
            <p className="text-muted-foreground tabular-nums">{plural(data.meta.total, ...unit)}</p>
            <Pagination page={data.meta.page} totalPages={data.meta.totalPages} onPage={onPage} />
          </div>
        </>
      )}
    </section>
  );
}
