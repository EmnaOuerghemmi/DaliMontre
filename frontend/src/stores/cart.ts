'use client';

import { create } from 'zustand';
import { api } from '@/lib/api/client';
import type { Cart } from '@/types/api';

interface CartState {
  cart: Cart | null;
  isOpen: boolean;
  /** Le dernier chargement a échoué. Distinct de `cart: null`, vrai aussi pendant le chargement. */
  failed: boolean;
  /** Lignes en cours de modification. */
  pending: Set<string>;
  setOpen: (isOpen: boolean) => void;
  load: () => Promise<void>;
  add: (productId: string, variantId: string | null, quantity: number) => Promise<void>;
  setQuantity: (itemId: string, quantity: number) => Promise<void>;
  remove: (itemId: string) => Promise<void>;
}

/** Reflet du panier enregistré en base. Rien n'est conservé dans le navigateur, hormis un cookie HttpOnly. */
export const useCart = create<CartState>((set, get) => {
  const mutate = async (itemId: string, request: () => Promise<Cart>) => {
    set({ pending: new Set(get().pending).add(itemId) });
    try {
      set({ cart: await request() });
    } finally {
      const pending = new Set(get().pending);
      pending.delete(itemId);
      set({ pending });
    }
  };
  return {
    cart: null,
    isOpen: false,
    failed: false,
    pending: new Set(),
    setOpen: (isOpen) => {
      set({ isOpen });
      // Prix et stocks ont pu changer depuis l'ajout.
      if (isOpen) void get().load();
    },
    load: async () => {
      set({ failed: false });
      try {
        set({ cart: await api<Cart>('/cart') });
      } catch {
        set({ failed: true });
      }
    },
    add: async (productId, variantId, quantity) => {
      set({ cart: await api<Cart>('/cart/items', { method: 'POST', body: { productId, variantId, quantity } }), isOpen: true });
    },
    setQuantity: (id, quantity) => mutate(id, () => api<Cart>(`/cart/items/${id}`, { method: 'PATCH', body: { quantity } })),
    remove: (id) => mutate(id, () => api<Cart>(`/cart/items/${id}`, { method: 'DELETE' })),
  };
});
