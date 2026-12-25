'use client';

import { SlidersHorizontal, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useId, useState, useTransition } from 'react';
import { Rating } from '@/components/shared/rating';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import type { Taxonomy } from '@/types/api';
import { type FilterKey, type Filters, SORTS, toQuery } from './params';

interface Props {
  basePath: string;
  filters: Filters;
  hidden: FilterKey[];
  categories: Taxonomy[];
  brands: Taxonomy[];
  range: { min: string; max: string } | null;
  countLabel: string;
  children: ReactNode;
}
type Apply = (change: Filters) => void;

const GENDERS = [
  ['femme', 'Femme'],
  ['homme', 'Homme'],
  ['unisexe', 'Unisexe'],
] as const;

export function CatalogControls({ basePath, filters, hidden, children, countLabel, ...lists }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);

  const go = (next: Filters) => startTransition(() => router.push(basePath + toQuery(next), { scroll: false }));
  const apply: Apply = (change) => go({ ...filters, page: undefined, ...change });
  const reset = () => go({ q: filters.q, tri: filters.tri });
  const chips = activeFilters(filters, lists);
  const panel = <FilterPanel key={toQuery(filters)} filters={filters} hidden={hidden} apply={apply} {...lists} />;

  return (
    <>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-y py-3">
        <p className="tabular-nums" role="status">
          {countLabel}
        </p>
        <div className="flex items-center gap-2 max-sm:w-full max-sm:justify-between">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" className="lg:hidden">
                <SlidersHorizontal /> Filtrer{chips.length > 0 && ` (${chips.length})`}
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[88vw] max-w-sm gap-0">
              <SheetHeader className="border-b">
                <SheetTitle className="font-display text-xl font-normal text-navy">Filtres</SheetTitle>
                <SheetDescription className="sr-only">Affiner la liste des articles</SheetDescription>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto px-4">{panel}</div>
              <div className="grid grid-cols-2 gap-2 border-t p-4">
                <Button variant="outline" onClick={reset} disabled={!chips.length}>
                  Réinitialiser
                </Button>
                <Button onClick={() => setOpen(false)}>Voir {countLabel}</Button>
              </div>
            </SheetContent>
          </Sheet>
          <Select value={filters.tri ?? 'newest'} onValueChange={(tri) => apply({ tri: tri === 'newest' ? undefined : tri })}>
            <SelectTrigger aria-label="Trier par" className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORTS.map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {chips.length > 0 && (
        <ul className="mt-4 flex flex-wrap items-center gap-2" aria-label="Filtres actifs">
          {chips.map((chip) => (
            <li key={chip.label}>
              <button type="button" onClick={() => apply(chip.without)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-mist pr-2.5 pl-3.5 text-sm text-navy hover:bg-border" aria-label={`Retirer le filtre ${chip.label}`}>
                {chip.label} <X className="size-3.5" />
              </button>
            </li>
          ))}
          <li>
            <button type="button" onClick={reset} className="px-2 text-sm text-navy underline underline-offset-4">
              Tout réinitialiser
            </button>
          </li>
        </ul>
      )}

      <div className="mt-8 grid gap-10 lg:grid-cols-[15rem_1fr] xl:gap-14">
        <aside className="hidden lg:block" aria-label="Filtres">
          {panel}
        </aside>
        <div aria-busy={pending} className={cn('min-w-0 transition-opacity', pending && 'opacity-40')}>
          {children}
        </div>
      </div>
    </>
  );
}

function activeFilters(f: Filters, { categories, brands }: { categories: Taxonomy[]; brands: Taxonomy[] }) {
  const chips: { label: string; without: Filters }[] = [];
  const list = (key: 'categorie' | 'marque', source: Taxonomy[]) => {
    const slugs = f[key]?.split(',') ?? [];
    for (const slug of slugs) chips.push({ label: source.find((x) => x.slug === slug)?.name ?? slug, without: { [key]: slugs.filter((s) => s !== slug).join(',') } });
  };
  list('categorie', categories);
  list('marque', brands);
  if (f.genre) chips.push({ label: GENDERS.find(([v]) => v === f.genre)?.[1] ?? f.genre, without: { genre: undefined } });
  if (f.prixMin) chips.push({ label: `Dès ${f.prixMin} DT`, without: { prixMin: undefined } });
  if (f.prixMax) chips.push({ label: `Jusqu’à ${f.prixMax} DT`, without: { prixMax: undefined } });
  if (f.note) chips.push({ label: `${f.note} étoiles et plus`, without: { note: undefined } });
  if (f.stock === 'true') chips.push({ label: 'En stock', without: { stock: undefined } });
  if (f.promo === 'true') chips.push({ label: 'En promotion', without: { promo: undefined } });
  return chips;
}

function FilterPanel({ filters, hidden, apply, categories, brands, range }: { filters: Filters; hidden: FilterKey[]; apply: Apply } & Pick<Props, 'categories' | 'brands' | 'range'>) {
  return (
    <div className="divide-y [&>*]:py-6 lg:[&>*:first-child]:pt-0">
      {!hidden.includes('categorie') && <CheckList legend="Catégorie" items={categories} value={filters.categorie} onChange={(categorie) => apply({ categorie })} />}
      {!hidden.includes('genre') && (
        <Group label="Pour" className="flex flex-wrap gap-2">
            {GENDERS.map(([value, label]) => (
              <button key={value} type="button" aria-pressed={filters.genre === value} onClick={() => apply({ genre: filters.genre === value ? undefined : value })} className={cn('h-10 rounded-full border border-input px-4 text-navy hover:border-navy', filters.genre === value && 'border-navy bg-navy text-white')}>
                {label}
              </button>
            ))}
        </Group>
      )}
      <CheckList legend="Marque" items={brands} value={filters.marque} onChange={(marque) => apply({ marque })} />
      <PriceFilter filters={filters} range={range} apply={apply} />
      <Group label="Note minimale" className="grid gap-1">
          {[4, 3, 2].map((n) => (
            <button key={n} type="button" aria-pressed={filters.note === String(n)} onClick={() => apply({ note: filters.note === String(n) ? undefined : String(n) })} className={cn('-mx-2 flex items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-mist', filters.note === String(n) && 'bg-mist font-medium')}>
              <Rating value={n} /> et plus
            </button>
          ))}
      </Group>
      <Group label="Disponibilité" className="grid gap-3">
        <Check label="En stock" checked={filters.stock === 'true'} onChange={(on) => apply({ stock: on ? 'true' : undefined })} />
        <Check label="En promotion" checked={filters.promo === 'true'} onChange={(on) => apply({ promo: on ? 'true' : undefined })} />
      </Group>
    </div>
  );
}

/** Groupe étiqueté : un vrai fieldset ferait remonter sa légende sur la bordure de séparation. */
function Group({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id}>
      <h3 id={id} className="mb-3 font-sans font-medium">
        {label}
      </h3>
      <div className={className}>{children}</div>
    </div>
  );
}

function Check({ label, count, checked, onChange }: { label: string; count?: number; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <Label className="flex cursor-pointer items-center gap-2.5 text-base font-normal">
      <Checkbox checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      <span className="flex-1">{label}</span>
      {count !== undefined && <span className="text-sm text-muted-foreground tabular-nums">{count}</span>}
    </Label>
  );
}

function CheckList({ legend, items, value, onChange }: { legend: string; items: Taxonomy[]; value?: string; onChange: (value: string) => void }) {
  const selected = value?.split(',') ?? [];
  if (!items.length) return null;
  return (
    <Group label={legend} className="grid gap-3">
      {items.map((i) => (
        <Check key={i.id} label={i.name} count={i.productCount} checked={selected.includes(i.slug)} onChange={(on) => onChange((on ? [...selected, i.slug] : selected.filter((s) => s !== i.slug)).join(','))} />
      ))}
    </Group>
  );
}

function PriceFilter({ filters, range, apply }: { filters: Filters; range: Props['range']; apply: Apply }) {
  const [min, setMin] = useState(filters.prixMin ?? '');
  const [max, setMax] = useState(filters.prixMax ?? '');
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 6);
  const inverted = !!min && !!max && Number(min) > Number(max);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!inverted) apply({ prixMin: min || undefined, prixMax: max || undefined });
      }}
    >
      <Group label="Prix (DT)">
        <div className="flex items-center gap-2">
          <Input inputMode="numeric" aria-label="Prix minimum" value={min} onChange={(e) => setMin(digits(e.target.value))} placeholder={range ? String(Math.floor(Number(range.min))) : 'Min'} />
          <span className="text-muted-foreground">à</span>
          <Input inputMode="numeric" aria-label="Prix maximum" value={max} onChange={(e) => setMax(digits(e.target.value))} placeholder={range ? String(Math.ceil(Number(range.max))) : 'Max'} />
        </div>
        {inverted && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            Le minimum dépasse le maximum.
          </p>
        )}
        <Button type="submit" variant="outline" size="sm" className="mt-3 w-full" disabled={inverted}>
          Appliquer le prix
        </Button>
      </Group>
    </form>
  );
}
