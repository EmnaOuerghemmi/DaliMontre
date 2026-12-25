import { SearchX } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Pagination } from '@/components/shared/pagination';
import { EmptyState } from '@/components/shared/states';
import { ProductGrid } from '@/components/shop/product-card';
import { Button } from '@/components/ui/button';
import { serverGet } from '@/lib/api/server';
import { plural } from '@/lib/format';
import type { Paginated, ProductCardData, Taxonomy } from '@/types/api';
import { CatalogControls } from './catalog-controls';
import { type FilterKey, type Filters, readFilters, type SearchParams, toApiQuery, toQuery } from './params';

interface Props {
  basePath: string;
  title: string;
  intro?: string | null;
  searchParams: SearchParams;
  /** Filtres imposés par la page (catégorie ou genre), non modifiables par le visiteur. */
  fixed?: Filters;
}

export async function CatalogView({ basePath, title, intro, searchParams, fixed = {} }: Props) {
  const filters: Filters = readFilters(await searchParams);
  for (const key of Object.keys(fixed) as FilterKey[]) delete filters[key];

  const [result, categories, brands, range] = await Promise.all([
    serverGet<Paginated<ProductCardData>>(`/products?${toApiQuery({ ...filters, ...fixed })}`),
    serverGet<Taxonomy[]>('/categories'),
    serverGet<Taxonomy[]>('/brands'),
    serverGet<{ min: string; max: string }>('/products/price-range'),
  ]);
  const { items, meta } = result!;
  if (!items.length && meta.total > 0) redirect(basePath + toQuery({ ...filters, page: String(meta.totalPages) }));

  return (
    <div className="container-page pt-10 lg:pt-14">
      <h1 className="font-display text-[clamp(2.25rem,1.6rem+2.4vw,3.5rem)] leading-none">{title}</h1>
      {intro && <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{intro}</p>}
      <CatalogControls
        basePath={basePath}
        filters={filters}
        hidden={Object.keys(fixed) as FilterKey[]}
        categories={(categories ?? []).filter((c) => c.productCount > 0)}
        brands={(brands ?? []).filter((b) => b.productCount > 0)}
        range={range}
        countLabel={plural(meta.total, 'article')}
      >
        {items.length ? (
          <>
            <ProductGrid products={items} columns={3} priorityCount={3} />
            <Pagination className="mt-14" page={meta.page} totalPages={meta.totalPages} href={(page) => basePath + toQuery({ ...filters, page: String(page) })} />
          </>
        ) : (
          <EmptyState
            icon={SearchX}
            title="Aucun article ne correspond"
            action={
              <Button asChild>
                <Link href={basePath + (filters.q ? toQuery({ q: filters.q }) : '')}>Réinitialiser les filtres</Link>
              </Button>
            }
          >
            Élargissez la fourchette de prix, retirez un filtre ou vérifiez l’orthographe de votre recherche.
          </EmptyState>
        )}
      </CatalogControls>
    </div>
  );
}
