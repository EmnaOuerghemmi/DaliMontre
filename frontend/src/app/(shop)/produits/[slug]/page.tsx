import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ProductGrid } from '@/components/shop/product-card';
import { ProductGallery } from '@/features/products/product-gallery';
import { ProductPurchase } from '@/features/products/product-purchase';
import { ProductReviews } from '@/features/products/product-reviews';
import { getSettings, serverGet } from '@/lib/api/server';
import { formatPrice, GENDER_LABEL } from '@/lib/format';
import type { ProductCardData, ProductDetail } from '@/types/api';

type Props = { params: Promise<{ slug: string }> };
const getProduct = async (params: Props['params']) => serverGet<ProductDetail>(`/products/${encodeURIComponent((await params).slug)}`);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProduct(params);
  if (!p) return {};
  return {
    title: `${p.name}, ${p.brand.name}`,
    description: p.description.slice(0, 160),
    alternates: { canonical: `/produits/${p.slug}` },
    openGraph: { images: p.images.slice(0, 1).map((i) => i.url) },
  };
}

export default async function ProductPage({ params }: Props) {
  const p = await getProduct(params);
  if (!p) notFound();
  const [settings, similar] = await Promise.all([getSettings(), serverGet<ProductCardData[]>(`/products/${p.slug}/similar`)]);
  const specs = [...p.specs, { label: 'Collection', value: GENDER_LABEL[p.gender] }, { label: 'Référence', value: p.sku }];
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name,
    sku: p.sku,
    description: p.description,
    image: p.images.map((i) => i.url),
    brand: { '@type': 'Brand', name: p.brand.name },
    offers: { '@type': 'Offer', price: p.effectivePrice, priceCurrency: 'TND', availability: `https://schema.org/${p.stock > 0 ? 'InStock' : 'OutOfStock'}` },
    ...(p.ratingCount > 0 && { aggregateRating: { '@type': 'AggregateRating', ratingValue: p.ratingAverage, reviewCount: p.ratingCount } }),
  };

  return (
    <div className="container-page pt-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <nav aria-label="Fil d’Ariane" className="mb-6 text-sm text-muted-foreground">
        <ol className="flex flex-wrap gap-x-2 gap-y-1">
          <li>
            <Link href="/catalogue" className="hover:underline">
              Catalogue
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href={`/catalogue/${p.category.slug}`} className="hover:underline">
              {p.category.name}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">{p.name}</li>
        </ol>
      </nav>
      <div className="grid gap-8 md:grid-cols-2 md:gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
        <ProductGallery images={p.images} name={p.name} />
        <ProductPurchase product={p} deliveryInfo={settings.deliveryInfo} />
      </div>
      <div className="mt-14 grid gap-12 md:grid-cols-2 lg:mt-20 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
        <section>
          <h2 className="heading-section">Description</h2>
          <p className="mt-5 max-w-[65ch] text-lg leading-relaxed whitespace-pre-line">{p.description}</p>
        </section>
        <section>
          <h2 className="heading-section">Caractéristiques</h2>
          <dl className="mt-5 divide-y border-y">
            {specs.map((s) => (
              <div key={s.label} className="grid grid-cols-2 gap-4 py-3">
                <dt className="text-muted-foreground">{s.label}</dt>
                <dd className="text-navy wrap-anywhere">{s.value}</dd>
              </div>
            ))}
            <div className="grid grid-cols-2 gap-4 py-3">
              <dt className="text-muted-foreground">Livraison</dt>
              <dd className="text-navy tabular-nums">{Number(settings.shippingFee) > 0 ? formatPrice(settings.shippingFee) : 'Offerte'}</dd>
            </div>
          </dl>
        </section>
      </div>
      <ProductReviews slug={p.slug} average={p.ratingAverage} count={p.ratingCount} />
      {!!similar?.length && (
        <section className="mt-16 lg:mt-24">
          <h2 className="heading-section mb-8">Dans le même esprit</h2>
          <ProductGrid products={similar.slice(0, 4)} />
        </section>
      )}
    </div>
  );
}
