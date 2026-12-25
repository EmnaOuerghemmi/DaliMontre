'use client';

import { Search, SlidersHorizontal } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function SearchFilter({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  const [draft, setDraft] = useState(value);
  const callback = useRef(onChange);
  useEffect(() => {
    callback.current = onChange;
  });
  useEffect(() => {
    if (draft === value) return;
    const timer = setTimeout(() => callback.current(draft.trim()), 350);
    return () => clearTimeout(timer);
  }, [draft, value]);
  return (
    <div className="relative min-w-0 sm:min-w-60 sm:flex-1">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <Input type="search" aria-label="Rechercher" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={placeholder} maxLength={100} className="pl-9" />
    </div>
  );
}

/** Sur téléphone, les filtres nombreux se rangent derrière un bouton pour laisser voir la liste. */
export function MoreFilters({ active, children }: { active: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" className="sm:hidden" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <SlidersHorizontal /> {open ? 'Masquer les filtres' : `Filtrer et trier${active ? ` (${active})` : ''}`}
      </Button>
      <div className={open ? 'grid gap-2 sm:contents' : 'hidden sm:contents'}>{children}</div>
    </>
  );
}

const ALL = 'all';
/** `options` : [valeur, libellé]. La valeur vide signifie « tous ». */
export function SelectFilter({ label, allLabel, value, options, onChange, className = 'w-48' }: { label: string; allLabel?: string; value: string; options: (readonly [string, string])[]; onChange: (value: string) => void; className?: string }) {
  return (
    <Select value={value || (allLabel ? ALL : options[0]?.[0])} onValueChange={(v) => onChange(v === ALL ? '' : v)}>
      <SelectTrigger aria-label={label} className={`${className} max-sm:w-full`}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {allLabel && <SelectItem value={ALL}>{allLabel}</SelectItem>}
        {options.map(([v, l]) => (
          <SelectItem key={v} value={v}>
            {l}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
