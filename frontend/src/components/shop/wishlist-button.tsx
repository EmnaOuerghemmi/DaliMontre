'use client';

import { Heart } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useLoginGate } from '@/components/shared/require-auth';
import { errorMessage } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { useWishlist } from '@/stores/wishlist';

export function WishlistButton({ productId, name, className, withLabel }: { productId: string; name: string; className?: string; withLabel?: boolean }) {
  const saved = useWishlist((s) => !!s.items?.some((p) => p.id === productId));
  const toggle = useWishlist((s) => s.toggle);
  const [busy, setBusy] = useState(false);
  const gate = useLoginGate();

  const click = async () => {
    setBusy(true);
    try {
      if (!(await gate('Connectez-vous pour enregistrer vos favoris.'))) return;
      toast.success((await toggle(productId)) ? 'Ajouté à vos favoris' : 'Retiré de vos favoris');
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
      aria-pressed={saved}
      aria-label={withLabel ? undefined : `${saved ? 'Retirer des' : 'Ajouter aux'} favoris : ${name}`}
      className={cn('inline-flex items-center justify-center gap-2 rounded-full bg-white/90 text-navy transition-colors hover:bg-white', withLabel ? 'h-13 rounded-md border border-input px-5' : 'size-10', className)}
    >
      <Heart className={cn('size-5', saved && 'fill-orange text-orange')} />
      {withLabel && (saved ? 'Dans vos favoris' : 'Ajouter aux favoris')}
    </button>
  );
}
