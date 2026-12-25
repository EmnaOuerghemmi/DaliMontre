import type { Metadata } from 'next';
import { CatalogView } from '@/features/catalog/catalog-view';
import type { SearchParams } from '@/features/catalog/params';

export const metadata: Metadata = { title: 'Montres et accessoires homme', alternates: { canonical: '/homme' } };

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return <CatalogView basePath="/homme" title="Homme" searchParams={searchParams} fixed={{ genre: 'homme' }} />;
}
