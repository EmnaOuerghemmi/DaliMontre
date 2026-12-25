import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

export function AdminPage({ title, back, actions, children }: { title: React.ReactNode; back?: { href: string; label: string }; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      {back && (
        <Link href={back.href} className="mb-3 inline-flex items-center gap-1 text-navy hover:underline">
          <ChevronLeft className="size-4" /> {back.label}
        </Link>
      )}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex min-w-0 flex-wrap items-center gap-3 text-[1.65rem] leading-tight wrap-anywhere sm:text-3xl">{title}</h1>
        {actions && <div className={cn('flex flex-wrap gap-2', back && 'max-sm:w-full max-sm:*:grow')}>{actions}</div>}
      </div>
      {children}
    </>
  );
}

export function Panel({ title, actions, className, children }: { title?: string; actions?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn('min-w-0 content-start rounded-lg bg-white p-4 sm:p-5', className)}>
      {title && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 [.grid>&]:mb-0">
          <h2 className="text-lg">{title}</h2>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export const Tag = ({ tone = 'neutral', children }: { tone?: 'neutral' | 'good' | 'warn' | 'bad'; children: React.ReactNode }) => (
  <span className={cn('inline-block rounded-sm px-2 py-0.5 text-sm whitespace-nowrap', { neutral: 'bg-mist text-navy', good: 'bg-[#d6f0e0] text-[#0d5130]', warn: 'bg-orange text-ink', bad: 'bg-[#fbe3e0] text-[#8c1c13]' }[tone])}>{children}</span>
);
