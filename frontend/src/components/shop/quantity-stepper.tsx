'use client';

import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

export function QuantityStepper({ value, max, onChange, disabled, label, size = 'md' }: { value: number; max: number; onChange: (value: number) => void; disabled?: boolean; label: string; size?: 'sm' | 'md' }) {
  const button = cn('grid place-items-center text-navy hover:bg-mist disabled:pointer-events-none disabled:opacity-30', size === 'sm' ? 'size-9' : 'size-12');
  return (
    <div role="group" aria-label={`Quantité : ${label}`} className="inline-flex items-center rounded-md border border-input">
      <button type="button" className={button} disabled={disabled || value <= 1} onClick={() => onChange(value - 1)} aria-label="Diminuer la quantité">
        <Minus className="size-4" />
      </button>
      <span className={cn('min-w-8 text-center tabular-nums', disabled && 'opacity-50')} aria-live="polite">
        {value}
      </span>
      <button type="button" className={button} disabled={disabled || value >= max} onClick={() => onChange(value + 1)} aria-label="Augmenter la quantité">
        <Plus className="size-4" />
      </button>
    </div>
  );
}
