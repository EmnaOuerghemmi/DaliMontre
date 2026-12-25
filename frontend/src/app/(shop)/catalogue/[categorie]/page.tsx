import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CatalogView } from '@/features/catalog/catalog-view';
import type { SearchParams } from '@/features/catalog/params';
import { serverGet } from '@/lib/api/server';
import type { Taxonomy } from '@/types/api';

type Props = { params: Promise<{ categorie: string }>; searchParams: SearchParams };

const find = async (params: Props['params']) => {
  const { categorie } = await params;
  return (await serverGet<Taxonomy[]>('/categories'))?.find((c) => c.slug === categorie);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = await find(params);
  return category ? { title: category.name, description: category.description ?? undefined, alternates: { canonical: `/catalogue/${category.slug}` } } : {};
}

export default async function Page({ params, searchParams }: Props) {
  const category = await find(params);
  if (!category) notFound();
  return <CatalogView basePath={`/catalogue/${category.slug}`} title={category.name} intro={category.description} searchParams={searchParams} fixed={{ categorie: category.slug }} />;
}
