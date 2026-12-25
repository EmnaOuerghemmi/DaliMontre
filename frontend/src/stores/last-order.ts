'use client';

import { create } from 'zustand';
import type { Order } from '@/types/api';

/** Commande tout juste passée, gardée en mémoire le temps d'afficher la confirmation à un visiteur sans compte. */
export const useLastOrder = create<{ order: Order | null; set: (order: Order) => void }>((set) => ({
  order: null,
  set: (order) => set({ order }),
}));
