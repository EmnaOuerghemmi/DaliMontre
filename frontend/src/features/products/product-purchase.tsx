'use client';

import { Banknote, Truck } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { SubmitButton } from '@/components/shared/field';
import { Price, SaleTag } from '@/components/shared/price';
import { Rating } from '@/components/shared/rating';
import { QuantityStepper } from '@/components/shop/quantity-stepper';
import { WishlistButton } from '@/components/shop/wishlist-button';
import { errorMessage } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { useCart } from '@/stores/cart';
import type { ProductDetail } from '@/types/api';

const MAX_PER_LINE = 20;
const LOW_STOCK = 5;

export function ProductPurchase({ product: p, deliveryInfo }: { product: ProductDetail; deliveryInfo: string }) {
  const [variantId, setVariantId] = useState(p.variants.find((v) => v.stock > 0)?.id ?? p.variants[0]?.id ?? null);
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const add = useCart((s) => s.add);

  const variant = p.variants.find((v) => v.id === variantId);
  const { price, effectivePrice, stock } = variant ?? p;
  const max = Math.min(stock, MAX_PER_LINE);

  const submit = async () => {
    setBusy(true);
    try {
      await add(p.id, variantId, quantity);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <Link href={`/catalogue?marque=${p.brand.slug}`} className="text-lg text-muted-foreground hover:underline">
        {p.brand.name}
      </Link>
      <h1 className="mt-1 text-[clamp(1.9rem,1.5rem+1.8vw,3.25rem)] leading-[1.05] wrap-anywhere">{p.name}</h1>
      {p.ratingCount > 0 && (
        <a href="#avis" className="mt-3 inline-block">
          <Rating value={p.ratingAverage} count={p.ratingCount} size={18} />
        </a>
      )}
      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Price price={price} effectivePrice={effectivePrice} className="text-2xl" />
        <SaleTag price={price} effectivePrice={effectivePrice} />
      </div>

      {p.variants.length > 0 && (
        <fieldset className="mt-8">
          <legend className="mb-3 font-medium text-navy">Variante : {variant?.name}</legend>
          <div className="flex flex-wrap gap-2">
            {p.variants.map((v) => (
              <button
                key={v.id}
                type="button"
                aria-pressed={v.id === variantId}
                onClick={() => {
                  setVariantId(v.id);
                  setQuantity((q) => Math.max(1, Math.min(q, v.stock)));
                }}
                className={cn('inline-flex h-12 items-center gap-2.5 rounded-md border border-input px-4 hover:border-navy', v.id === variantId && 'border-navy ring-1 ring-navy', v.stock === 0 && 'text-muted-foreground line-through')}
              >
                {v.colorHex && <span className="size-5 rounded-full border border-ink/20" style={{ background: v.colorHex }} />}
                {v.name}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <p className={cn('mt-8 flex items-center gap-2 font-medium', stock === 0 ? 'text-destructive' : 'text-navy')} data-testid="stock">
        <span className={cn('size-2.5 rounded-full', stock === 0 ? 'bg-destructive' : stock <= LOW_STOCK ? 'bg-orange' : 'bg-[#1f8a5b]')} aria-hidden="true" />
        {stock === 0 ? 'Épuisé' : stock <= LOW_STOCK ? `Plus que ${stock} en stock` : 'En stock'}
      </p>

      <div className="mt-4 flex flex-wrap gap-3">
        {stock > 0 && <QuantityStepper value={quantity} max={max} onChange={setQuantity} label={p.name} />}
        <SubmitButton type="button" size="lg" pending={busy} disabled={stock === 0} onClick={submit} className="min-w-52 flex-1">
          {stock === 0 ? 'Épuisé' : 'Ajouter au panier'}
        </SubmitButton>
        <WishlistButton productId={p.id} name={p.name} withLabel className="max-lg:w-full" />
      </div>

      <ul className="mt-8 grid gap-4 border-t pt-6">
        <li className="flex gap-3">
          <Banknote className="mt-0.5 size-5 shrink-0 text-slate" aria-hidden="true" />
          <span>Vous payez en espèces au livreur, à la réception du colis.</span>
        </li>
        {deliveryInfo && (
          <li className="flex gap-3">
            <Truck className="mt-0.5 size-5 shrink-0 text-slate" aria-hidden="true" />
            <span className="whitespace-pre-line">{deliveryInfo}</span>
          </li>
        )}
      </ul>
    </div>
  );
}
