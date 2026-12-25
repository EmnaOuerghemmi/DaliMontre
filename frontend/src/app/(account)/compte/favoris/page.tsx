'use client';

import { Heart } from 'lucide-react';
import Link from 'next/link';
import { EmptyState } from '@/components/shared/states';
import { ProductGrid, ProductGridSkeleton } from '@/components/shop/product-card';
import { Button } from '@/components/ui/button';
import { AccountTitle } from '@/features/account/account-title';
import { useWishlist } from '@/stores/wishlist';

export default function WishlistPage() {
  const items = useWishlist((s) => s.items);
  return (
    <>
      <AccountTitle title="Mes favoris" />
      {!items ? (
        <ProductGridSkeleton count={3} columns={3} />
      ) : items.length ? (
        <ProductGrid products={items} columns={3} />
      ) : (
        <EmptyState
          icon={Heart}
          title="Aucun favori"
          className="py-6"
          action={
            <Button asChild>
              <Link href="/catalogue">Voir le catalogue</Link>
            </Button>
          }
        >
          Touchez le cœur d’un article pour le retrouver ici.
        </EmptyState>
      )}
    </>
  );
}
