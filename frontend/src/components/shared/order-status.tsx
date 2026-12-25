import { Check, X } from 'lucide-react';
import { formatDateTime, STATUS_LABEL } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { OrderHistoryEntry, OrderStatus } from '@/types/api';

const STATUS_STYLE: Record<OrderStatus, string> = {
  PENDING: 'bg-orange text-ink',
  CONFIRMED: 'bg-[#dbe6fb] text-navy',
  PROCESSING: 'bg-[#dbe6fb] text-navy',
  SHIPPED: 'bg-slate text-white',
  DELIVERED: 'bg-[#d6f0e0] text-[#0d5130]',
  CANCELLED: 'bg-[#fbe3e0] text-[#8c1c13]',
};

export const StatusBadge = ({ status, className }: { status: OrderStatus; className?: string }) => (
  <span className={cn('inline-block rounded-sm px-2 py-0.5 text-sm font-medium whitespace-nowrap', STATUS_STYLE[status], className)}>{STATUS_LABEL[status]}</span>
);

const STEPS: { status: OrderStatus; text: string }[] = [
  { status: 'PENDING', text: 'Commande reçue' },
  { status: 'CONFIRMED', text: 'Confirmée par la boutique' },
  { status: 'PROCESSING', text: 'Colis en préparation' },
  { status: 'SHIPPED', text: 'Remise au transporteur' },
  { status: 'DELIVERED', text: 'Livrée et payée' },
];

/** Suivi d'une commande. Une commande annulée s'arrête à la dernière étape atteinte. */
export function OrderTimeline({ history }: { history: OrderHistoryEntry[] }) {
  const reached = new Map(history.map((h) => [h.status, h]));
  const cancelled = reached.get('CANCELLED');
  const steps = cancelled ? STEPS.filter((s) => reached.has(s.status)) : STEPS;
  const lastIndex = steps.findLastIndex((s) => reached.has(s.status));
  return (
    <ol className="relative">
      {steps.map((step, i) => {
        const entry = reached.get(step.status);
        const current = !cancelled && i === lastIndex && step.status !== 'DELIVERED';
        const last = i === steps.length - 1 && !cancelled;
        return (
          <li key={step.status} className="relative flex gap-4 pb-7 last:pb-0" aria-current={current ? 'step' : undefined}>
            {!last && <Ticks done={i < lastIndex || !!cancelled} />}
            <span className={cn('z-10 grid size-8 shrink-0 place-items-center rounded-full border-2 bg-white', entry ? 'border-navy bg-navy text-white' : 'border-input', current && 'border-orange bg-orange text-ink')}>
              {entry && <Check className="size-4" strokeWidth={3} aria-hidden="true" />}
            </span>
            <div className="pt-0.5">
              <p className={cn('font-medium', entry ? 'text-navy' : 'text-muted-foreground')}>{step.text}</p>
              {entry && <time dateTime={entry.createdAt} className="text-sm text-muted-foreground">{formatDateTime(entry.createdAt)}</time>}
            </div>
          </li>
        );
      })}
      {cancelled && (
        <li className="relative flex gap-4">
          <span className="z-10 grid size-8 shrink-0 place-items-center rounded-full bg-destructive text-white">
            <X className="size-4" strokeWidth={3} aria-hidden="true" />
          </span>
          <div className="pt-0.5">
            <p className="font-medium text-destructive">Commande annulée</p>
            <time dateTime={cancelled.createdAt} className="text-sm text-muted-foreground">{formatDateTime(cancelled.createdAt)}</time>
            {cancelled.note && <p className="mt-1 text-sm">Motif : {cancelled.note}</p>}
          </div>
        </li>
      )}
    </ol>
  );
}

/** Graduations verticales entre deux étapes, rappel du cadran. */
const Ticks = ({ done }: { done: boolean }) => (
  <span className={cn('absolute top-9 bottom-1 left-[11px] w-2.5 bg-[repeating-linear-gradient(to_bottom,currentColor_0_1.5px,transparent_1.5px_6px)]', done ? 'text-navy' : 'text-input')} aria-hidden="true" />
);
