import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { DialTicks } from '@/components/shared/dial';
import { Rating } from '@/components/shared/rating';
import { LiveDial } from '@/components/shop/live-dial';
import { NewsletterForm } from '@/components/shop/newsletter-form';
import { ProductGrid } from '@/components/shop/product-card';
import { Button } from '@/components/ui/button';
import { getSettings, serverGet } from '@/lib/api/server';
import { formatPrice } from '@/lib/format';
import type { Paginated, ProductCardData, ReviewHighlight, Taxonomy } from '@/types/api';

export const metadata: Metadata = { alternates: { canonical: '/' } };

const products = (query: string) => serverGet<Paginated<ProductCardData>>(`/products?${query}`).then((r) => r?.items ?? []);

export default async function HomePage() {
  const [settings, categories, newest, best, sale, women, men, reviews] = await Promise.all([
    getSettings(),
    serverGet<Taxonomy[]>('/categories'),
    products('sort=newest&limit=8'),
    products('sort=popular&limit=4'),
    products('onSale=true&limit=4'),
    products('gender=WOMEN&limit=1'),
    products('gender=MEN&limit=1'),
    serverGet<ReviewHighlight[]>('/reviews/highlights'),
  ]);
  // Un produit jamais vendu n'a rien à faire dans les meilleures ventes.
  const sold = best.filter((p) => p.hasSales);
  const shown = (categories ?? []).filter((c) => c.productCount > 0);

  return (
    <>
      <section className="relative overflow-hidden bg-navy text-white">
        <div className="container-page relative grid items-center gap-x-10 gap-y-12 py-12 sm:py-16 md:grid-cols-[1.2fr_1fr] lg:min-h-[36rem]">
          <div>
            <h1 className="font-display text-[clamp(2.75rem,1.6rem+4.6vw,5.25rem)] leading-[.98] tracking-[-.02em] text-white">{settings.heroTitle}</h1>
            <p className="mt-6 max-w-md text-lg text-white/80">{settings.heroText}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button size="lg" asChild>
                <Link href="/femme">Montres et bijoux femme</Link>
              </Button>
              <Button size="lg" variant="outline" className="border-white/40 bg-transparent text-white hover:bg-white hover:text-navy" asChild>
                <Link href="/homme">Pour homme</Link>
              </Button>
            </div>
          </div>
          <div className="mx-auto w-full max-w-64 sm:max-w-80 md:mr-0 md:max-w-[max(18rem,min(30rem,100svh-11rem))]">
            <LiveDial imageUrl={settings.heroImageUrl} />
          </div>
        </div>
      </section>

      <div className="bg-mist">
        <dl className="container-page grid gap-x-8 gap-y-4 py-6 sm:grid-cols-3">
          <Fact term="Paiement à la livraison" text="En espèces, colis en main" />
          <Fact term="24 gouvernorats" text={Number(settings.shippingFee) > 0 ? `Livraison à ${formatPrice(settings.shippingFee)}` : 'Livraison offerte'} />
          {settings.freeShippingThreshold ? <Fact term="Livraison offerte" text={`Dès ${formatPrice(settings.freeShippingThreshold)} d’achat`} /> : <Fact term="Sans compte" text="Commandez en tant qu’invité" />}
        </dl>
      </div>

      {shown.length > 0 && (
        <Section title="Catégories">
          <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
            {shown.slice(0, 6).map((c) => (
              <li key={c.id}>
                <Link href={`/catalogue/${c.slug}`} className="group block text-center">
                  <span className="relative mx-auto block aspect-square w-full max-w-44">
                    <DialTicks className="absolute inset-0 text-input transition-[transform,color] duration-500 group-hover:rotate-30 group-hover:text-navy" length={5} />
                    <span className="absolute inset-[11%] overflow-hidden rounded-full bg-mist">{c.imageUrl && <Image src={c.imageUrl} alt="" fill sizes="180px" className="object-cover" />}</span>
                  </span>
                  <span className="mt-3 block font-display text-xl text-navy">{c.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {newest.length > 0 && (
        <Section title="Nouveautés" href="/catalogue?tri=newest" linkLabel="Toutes les nouveautés">
          <ProductGrid products={newest} />
        </Section>
      )}

      {(women[0] || men[0]) && (
        <Section title="Collections">
          <div className="grid gap-4 md:grid-cols-2">
            {women[0] && <Collection href="/femme" title="Femme" text="Cadrans fins, bijoux et sacs" product={women[0]} />}
            {men[0] && <Collection href="/homme" title="Homme" text="Montres, ceintures et lunettes" product={men[0]} />}
          </div>
        </Section>
      )}

      {sold.length > 0 && (
        <Section title="Meilleures ventes" href="/catalogue?tri=popular" linkLabel="Voir le classement">
          <ProductGrid products={sold} />
        </Section>
      )}

      {sale.length > 0 && (
        <Section title="Promotions" href="/catalogue?promo=true" linkLabel="Toutes les promotions">
          <ProductGrid products={sale} />
        </Section>
      )}

      {!!reviews?.length && (
        <Section title="Avis clients">
          <ul className="grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-3">
            {reviews.map((r) => (
              <li key={r.id} className="bg-white py-6 sm:p-6">
                <Rating value={r.rating} />
                <blockquote className="mt-3 text-lg leading-relaxed">{r.comment}</blockquote>
                <p className="mt-4 text-muted-foreground">
                  {r.author}, à propos de{' '}
                  <Link href={`/produits/${r.product.slug}`} className="text-navy underline underline-offset-4">
                    {r.product.name}
                  </Link>
                </p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {settings.newsletterEnabled && (
        <section className="mt-16 -mb-16 bg-mist lg:mt-24 lg:-mb-24">
          <div className="container-page grid items-center gap-6 py-14 lg:grid-cols-2">
            <div>
              <h2 className="heading-section">Newsletter</h2>
              <p className="mt-2 max-w-md text-muted-foreground">{settings.newsletterText}</p>
            </div>
            <NewsletterForm />
          </div>
        </section>
      )}
    </>
  );
}

const Fact = ({ term, text }: { term: string; text: string }) => (
  <div>
    <dt className="font-medium text-navy">{term}</dt>
    <dd className="text-muted-foreground tabular-nums">{text}</dd>
  </div>
);

const Section = ({ title, href, linkLabel, children }: { title: string; href?: string; linkLabel?: string; children: React.ReactNode }) => (
  <section className="container-page mt-20 lg:mt-24">
    <div className="mb-8 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
      <h2 className="heading-section">{title}</h2>
      {href && (
        <Link href={href} className="text-navy underline decoration-input underline-offset-4 hover:decoration-navy">
          {linkLabel}
        </Link>
      )}
    </div>
    {children}
  </section>
);

const Collection = ({ href, title, text, product }: { href: string; title: string; text: string; product: ProductCardData }) => (
  <Link href={href} className="group relative flex aspect-[5/4] items-end overflow-hidden bg-navy">
    {product.images[0] && <Image src={product.images[0].url} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.03]" />}
    <span className="absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-ink/85 to-transparent" />
    <span className="relative p-6 text-white lg:p-9">
      <span className="block font-display text-4xl lg:text-5xl">{title}</span>
      <span className="mt-1 block text-white/85">{text}</span>
    </span>
  </Link>
);
