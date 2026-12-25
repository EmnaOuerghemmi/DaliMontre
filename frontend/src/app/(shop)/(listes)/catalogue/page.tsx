import type { Metadata } from 'next';
import { CatalogView } from '@/features/catalog/catalog-view';
import type { SearchParams } from '@/features/catalog/params';

export const metadata: Metadata = { title: 'Montres et accessoires', alternates: { canonical: '/catalogue' } };

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return <CatalogView basePath="/catalogue" title="Montres et accessoires" searchParams={searchParams} />;
}
