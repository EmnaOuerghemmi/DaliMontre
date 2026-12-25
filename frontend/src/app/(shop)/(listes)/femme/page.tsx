import type { Metadata } from 'next';
import { CatalogView } from '@/features/catalog/catalog-view';
import type { SearchParams } from '@/features/catalog/params';

export const metadata: Metadata = { title: 'Montres et accessoires femme', alternates: { canonical: '/femme' } };

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return <CatalogView basePath="/femme" title="Femme" searchParams={searchParams} fixed={{ genre: 'femme' }} />;
}
