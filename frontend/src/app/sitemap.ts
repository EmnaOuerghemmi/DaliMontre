import type { MetadataRoute } from 'next';
import { serverGet } from '@/lib/api/server';
import type { Paginated, ProductCardData, Taxonomy } from '@/types/api';

export const dynamic = 'force-dynamic';
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const paths = ['/', '/catalogue', '/femme', '/homme', '/communaute', '/contact', '/pages/livraison', '/pages/retours', '/pages/conditions-generales', '/pages/confidentialite', '/pages/mentions-legales'];
  for (const c of (await serverGet<Taxonomy[]>('/categories')) ?? []) paths.push(`/catalogue/${c.slug}`);
  for (let page = 1, last = 1; page <= last && page <= 200; page++) {
    const result = await serverGet<Paginated<ProductCardData>>(`/products?limit=48&page=${page}`);
    last = result?.meta.totalPages ?? 0;
    for (const p of result?.items ?? []) paths.push(`/produits/${p.slug}`);
  }
  return paths.map((path) => ({ url: SITE + path }));
}
