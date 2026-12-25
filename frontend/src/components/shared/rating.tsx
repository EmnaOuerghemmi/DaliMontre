'use client';

import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Rating({ value, count, className, size = 16 }: { value: number; count?: number; className?: string; size?: number }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5', className)}>
      <span className="relative inline-flex" role="img" aria-label={`${value.toLocaleString('fr-FR')} sur 5`}>
        <Stars size={size} className="text-input" />
        <span className="absolute inset-0 overflow-hidden" style={{ width: `${(value / 5) * 100}%` }}>
          <Stars size={size} className="fill-orange text-orange" />
        </span>
      </span>
      {count !== undefined && <span className="text-sm text-muted-foreground tabular-nums">({count})</span>}
    </span>
  );
}

const Stars = ({ size, className }: { size: number; className: string }) => (
  <span className="flex shrink-0">
    {[1, 2, 3, 4, 5].map((i) => (
      <Star key={i} size={size} className={cn('shrink-0', className)} aria-hidden="true" />
    ))}
  </span>
);

export function RatingInput({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <div role="radiogroup" aria-label="Votre note" className="flex">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} sur 5`} onClick={() => onChange(n)} className="p-1.5">
          <Star className={cn('size-7 transition-colors', n <= value ? 'fill-orange text-orange' : 'text-input hover:text-orange')} />
        </button>
      ))}
    </div>
  );
}
