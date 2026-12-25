'use client';

import { Loader2, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { errorMessage } from '@/lib/api/client';
import { useCart } from '@/stores/cart';
import type { ProductCardData } from '@/types/api';

/** Ajout direct ; un produit à variantes renvoie vers sa fiche pour choisir. */
export function QuickAdd({ product }: { product: ProductCardData }) {
  const add = useCart((s) => s.add);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  if (!product.inStock) return null;

  const click = async () => {
    if (product.hasVariants) {
      router.push(`/produits/${product.slug}`);
      return;
    }
    setBusy(true);
    try {
      await add(product.id, null, 1);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      onClick={click}
      disabled={busy}
      aria-label={product.hasVariants ? `Choisir une variante : ${product.name}` : `Ajouter au panier : ${product.name}`}
      className="relative z-10 grid size-10 shrink-0 place-items-center rounded-full border border-navy text-navy transition-colors hover:bg-navy hover:text-white"
    >
      {busy ? <Loader2 className="size-5 animate-spin" /> : <Plus className="size-5" />}
    </button>
  );
}
