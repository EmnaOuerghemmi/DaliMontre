'use client';

import { Loader2, ShoppingBag, Trash2 } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { toast } from 'sonner';
import { Totals } from '@/components/shared/order-summary';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { QuantityStepper } from '@/components/shop/quantity-stepper';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { errorMessage } from '@/lib/api/client';
import { formatPrice, plural } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useCart } from '@/stores/cart';
import type { CartItem } from '@/types/api';

export function CartDrawer() {
  const { cart, failed, isOpen, setOpen, load } = useCart();
  const close = () => setOpen(false);
  return (
    <Sheet open={isOpen} onOpenChange={setOpen}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-md [@media(max-height:480px)]:overflow-y-auto">
        <SheetHeader className="border-b px-5 py-4">
          <SheetTitle className="font-display text-2xl font-normal text-navy">Votre panier</SheetTitle>
          <SheetDescription>{!cart ? 'Chargement du panier' : cart.count ? plural(cart.count, 'article') : 'Aucun article pour le moment'}</SheetDescription>
        </SheetHeader>
        {!cart && !failed ? (
          <div className="grid gap-5 p-5" role="status" aria-label="Chargement">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
        ) : !cart ? (
          <ErrorState className="flex-1" message="Le panier n’a pas pu être chargé." onRetry={() => void load()} />
        ) : cart.items.length === 0 ? (
          <EmptyState
            className="flex-1 justify-center"
            icon={ShoppingBag}
            title="Votre panier est vide"
            action={
              <Button asChild onClick={close}>
                <Link href="/catalogue">Voir le catalogue</Link>
              </Button>
            }
          >
            Ajoutez une montre ou un accessoire, il vous attendra ici.
          </EmptyState>
        ) : (
          <>
            <ul className="flex-1 divide-y overflow-y-auto overscroll-contain px-5 [@media(max-height:480px)]:flex-none" data-testid="cart-items">
              {cart.items.map((item) => (
                <CartLine key={item.id} item={item} onNavigate={close} />
              ))}
            </ul>
            <div className="grid gap-4 border-t bg-mist px-5 py-5">
              <FreeShipping subtotal={cart.subtotal} threshold={cart.freeShippingThreshold} />
              <Totals subtotal={cart.subtotal} shippingFee={cart.shippingFee} total={cart.total} />
              {!cart.canCheckout && <p className="text-sm text-destructive">Corrigez les articles signalés pour passer commande.</p>}
              <div className="grid gap-2">
                {cart.canCheckout ? (
                  <Button size="lg" asChild>
                    <Link href="/commande" onClick={close}>
                      Passer la commande
                    </Link>
                  </Button>
                ) : (
                  <Button size="lg" disabled>
                    Passer la commande
                  </Button>
                )}
                <Button variant="ghost" onClick={close}>
                  Continuer mes achats
                </Button>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

const issueText = (item: CartItem) =>
  ({
    UNAVAILABLE: 'Cet article n’est plus en vente.',
    OUT_OF_STOCK: 'Cet article est épuisé.',
    INSUFFICIENT_STOCK: `Il en reste ${item.maxQuantity}. Réduisez la quantité.`,
  })[item.issue!];

export function CartLine({ item, onNavigate }: { item: CartItem; onNavigate?: () => void }) {
  const pending = useCart((s) => s.pending.has(item.id));
  const { setQuantity, remove } = useCart.getState();
  const run = (action: Promise<void>) => void action.catch((e) => toast.error(errorMessage(e)));
  const gone = item.issue === 'UNAVAILABLE' || item.issue === 'OUT_OF_STOCK';
  return (
    <li className="flex gap-4 py-5">
      <div className={cn('relative size-24 shrink-0 overflow-hidden bg-mist', gone && 'opacity-50')}>{item.imageUrl && <Image src={item.imageUrl} alt="" fill sizes="96px" className="object-cover" />}</div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link href={`/produits/${item.slug}`} onClick={onNavigate} className="font-medium text-navy hover:underline">
              {item.name}
            </Link>
            {item.variantName && <p className="text-sm text-muted-foreground">{item.variantName}</p>}
            <p className="text-sm text-muted-foreground tabular-nums">{formatPrice(item.unitPrice)}</p>
          </div>
          <button type="button" onClick={() => run(remove(item.id))} disabled={pending} aria-label={`Retirer du panier : ${item.name}`} className="-mt-1 -mr-2 grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-mist hover:text-destructive">
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
          </button>
        </div>
        {item.issue && <p className="mt-1 text-sm text-destructive">{issueText(item)}</p>}
        {!gone && (
          <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-2">
            <QuantityStepper size="sm" value={item.quantity} max={item.maxQuantity} disabled={pending} label={item.name} onChange={(q) => run(setQuantity(item.id, Math.min(q, item.maxQuantity)))} />
            <p className="font-medium tabular-nums">{formatPrice(item.lineTotal)}</p>
          </div>
        )}
      </div>
    </li>
  );
}

export function FreeShipping({ subtotal, threshold }: { subtotal: string; threshold: string | null }) {
  if (!threshold || Number(subtotal) === 0) return null;
  const missing = Number(threshold) - Number(subtotal);
  return (
    <p className="text-sm">
      {missing > 0 ? (
        <>
          Plus que <strong className="tabular-nums">{formatPrice(missing.toFixed(3))}</strong> pour la livraison offerte.
        </>
      ) : (
        'La livraison vous est offerte.'
      )}
    </p>
  );
}
