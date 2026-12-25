import type { Metadata } from 'next';
import { CatalogView } from '@/features/catalog/catalog-view';
import { readFilters, type SearchParams } from '@/features/catalog/params';

export const metadata: Metadata = { title: 'Recherche', robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const { q } = readFilters(await searchParams);
  return <CatalogView basePath="/recherche" title={q ? `Résultats pour « ${q} »` : 'Recherche'} searchParams={searchParams} />;
}
