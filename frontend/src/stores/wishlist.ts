'use client';

import { create } from 'zustand';
import { api } from '@/lib/api/client';
import type { ProductCardData } from '@/types/api';

interface WishlistState {
  items: ProductCardData[] | null;
  load: () => Promise<void>;
  toggle: (productId: string) => Promise<boolean>;
  reset: () => void;
}

export const useWishlist = create<WishlistState>((set, get) => ({
  items: null,
  load: async () => {
    try {
      set({ items: await api<ProductCardData[]>('/wishlist') });
    } catch {
      set({ items: null });
    }
  },
  /** Renvoie true si le produit vient d'être ajouté. */
  toggle: async (productId) => {
    if (!get().items) await get().load();
    const isSaved = !!get().items?.some((p) => p.id === productId);
    await api(`/wishlist/${productId}`, { method: isSaved ? 'DELETE' : 'PUT' });
    await get().load();
    return !isSaved;
  },
  reset: () => set({ items: null }),
}));
