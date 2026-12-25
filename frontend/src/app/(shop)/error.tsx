'use client';

import { ErrorState } from '@/components/shared/states';

export default function ShopError({ reset }: { reset: () => void }) {
  return <ErrorState className="min-h-[50vh] justify-center" message="La boutique ne répond pas pour le moment. Votre panier est conservé. Réessayez dans un instant." onRetry={reset} />;
}
