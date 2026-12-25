import Image from 'next/image';
import Link from 'next/link';
import { Price, SaleTag } from '@/components/shared/price';
import { Rating } from '@/components/shared/rating';
import { WishlistButton } from '@/components/shop/wishlist-button';
import { QuickAdd } from '@/components/shop/quick-add';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import type { ProductCardData } from '@/types/api';

export function ProductCard({ product: p, priority = false }: { product: ProductCardData; priority?: boolean }) {
  const [image, second] = p.images;
  return (
    <article className="group relative flex flex-col" data-testid="product-card">
      <div className="relative aspect-[4/5] overflow-hidden bg-mist">
        {image && <Image src={image.url} alt={image.alt ?? p.name} fill priority={priority} sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw" className="object-cover" />}
        {second && <Image src={second.url} alt="" fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100" />}
        <SaleTag price={p.price} effectivePrice={p.effectivePrice} className="absolute top-3 left-0" />
        {!p.inStock && <span className="absolute inset-x-0 bottom-0 bg-navy/90 py-1.5 text-center text-sm text-white">Épuisé</span>}
      </div>
      <div className="flex flex-1 flex-col gap-1 pt-3.5">
        <p className="text-sm text-muted-foreground">{p.brand.name}</p>
        <h3 className="font-sans text-base leading-snug font-medium">
          <Link href={`/produits/${p.slug}`} className="after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:outline-ring">
            {p.name}
          </Link>
        </h3>
        {p.ratingCount > 0 && <Rating value={p.ratingAverage} count={p.ratingCount} size={14} />}
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <Price price={p.price} effectivePrice={p.effectivePrice} />
          <QuickAdd product={p} />
        </div>
      </div>
      <WishlistButton productId={p.id} name={p.name} className="absolute top-2 right-2 z-10" />
    </article>
  );
}

const GRID = 'grid grid-cols-2 gap-x-4 gap-y-10 lg:gap-x-6';
const COLUMNS = { 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-3 lg:grid-cols-4' };
type Columns = keyof typeof COLUMNS;

export const ProductGrid = ({ products, priorityCount = 0, columns = 4 }: { products: ProductCardData[]; priorityCount?: number; columns?: Columns }) => (
  <ul className={cn(GRID, COLUMNS[columns])}>
    {products.map((p, i) => (
      <li key={p.id} className="flex *:flex-1">
        <ProductCard product={p} priority={i < priorityCount} />
      </li>
    ))}
  </ul>
);

export const ProductGridSkeleton = ({ count = 8, columns = 4 }: { count?: number; columns?: Columns }) => (
  <div className={cn(GRID, COLUMNS[columns])} aria-hidden="true">
    {Array.from({ length: count }, (_, i) => (
      <div key={i}>
        <Skeleton className="aspect-[4/5] rounded-none" />
        <Skeleton className="mt-4 h-4 w-1/3" />
        <Skeleton className="mt-2 h-5 w-3/4" />
        <Skeleton className="mt-3 h-5 w-1/2" />
      </div>
    ))}
  </div>
);
