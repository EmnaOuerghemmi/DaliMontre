import { ProductGridSkeleton } from '@/components/shop/product-card';
import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <div className="container-page pt-14" role="status" aria-label="Chargement">
      <Skeleton className="mb-12 h-12 w-72 max-w-full" />
      <ProductGridSkeleton />
    </div>
  );
}
