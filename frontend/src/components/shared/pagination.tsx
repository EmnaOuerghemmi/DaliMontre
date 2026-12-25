import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

/** 1 … 4 [5] 6 … 12 */
function pageList(page: number, total: number): (number | 'gap')[] {
  const wanted = [...new Set([1, page - 1, page, page + 1, total])].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  return wanted.flatMap((p, i) => (i > 0 && p - wanted[i - 1]! > 1 ? (['gap', p] as const) : [p]));
}

interface Props {
  page: number;
  totalPages: number;
  /** Navigation par lien (pages publiques) ou par action (listes chargées dans le navigateur). */
  href?: (page: number) => string;
  onPage?: (page: number) => void;
  className?: string;
}

export function Pagination({ page, totalPages, href, onPage, className }: Props) {
  if (totalPages <= 1) return null;
  const item = (target: number, label: React.ReactNode, aria: string, extra?: string) => {
    const disabled = target < 1 || target > totalPages;
    const current = target === page;
    const cls = cn(
      'grid size-11 place-items-center rounded-full text-base tabular-nums transition-colors',
      current ? 'bg-navy text-white' : 'text-navy hover:bg-mist',
      disabled && 'pointer-events-none opacity-30',
      extra,
    );
    if (href && disabled) {
      return (
        <span className={cls} aria-hidden="true">
          {label}
        </span>
      );
    }
    if (href) {
      return (
        <Link href={href(target)} className={cls} aria-label={aria} aria-current={current ? 'page' : undefined}>
          {label}
        </Link>
      );
    }
    return (
      <button type="button" className={cls} aria-label={aria} aria-current={current ? 'page' : undefined} disabled={disabled} onClick={() => onPage?.(target)}>
        {label}
      </button>
    );
  };
  return (
    <nav aria-label="Pagination" className={cn('flex items-center justify-center gap-1', className)}>
      {item(page - 1, <ChevronLeft className="size-5" />, 'Page précédente')}
      {pageList(page, totalPages).map((p, i) =>
        p === 'gap' ? (
          <span key={`gap-${i}`} className="w-6 text-center text-muted-foreground">
            …
          </span>
        ) : (
          <span key={p}>{item(p, p, `Page ${p}`)}</span>
        ),
      )}
      {item(page + 1, <ChevronRight className="size-5" />, 'Page suivante')}
    </nav>
  );
}
