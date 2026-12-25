'use client';

import { create } from 'zustand';
import { api, setSessionLostHandler } from '@/lib/api/client';
import type { User } from '@/types/api';
import { useCart } from './cart';
import { useNotifications } from './notifications';
import { useWishlist } from './wishlist';

interface AuthState {
  user: User | null;
  /** false tant que la session n'a pas été vérifiée. */
  ready: boolean;
  init: () => Promise<void>;
  setUser: (user: User) => void;
  login: (email: string, password: string) => Promise<User>;
  register: (input: Record<string, unknown>) => Promise<User>;
  logout: () => Promise<void>;
}

/** Compte connecté, une fois la session vérifiée : un clic arrivé avant la réponse de l'API ne doit pas passer pour celui d'un visiteur. */
export const sessionUser = () =>
  new Promise<User | null>((resolve) => {
    const { ready, user } = useAuth.getState();
    if (ready) return resolve(user);
    const stop = useAuth.subscribe((s) => {
      if (!s.ready) return;
      stop();
      resolve(s.user);
    });
  });

export const useAuth = create<AuthState>((set) => {
  /** Recharge ce qui dépend du compte : le panier du visiteur vient d'être fusionné par l'API. */
  const enter = async (user: User) => {
    set({ user, ready: true });
    await Promise.all([useCart.getState().load(), useWishlist.getState().load(), useNotifications.getState().load()]);
    return user;
  };
  const leave = () => {
    set({ user: null, ready: true });
    useWishlist.getState().reset();
    useNotifications.getState().reset();
  };
  setSessionLostHandler(leave);

  return {
    user: null,
    ready: false,
    init: async () => {
      try {
        const { user } = await api<{ user: User | null }>('/auth/me');
        if (user) await enter(user);
        else {
          set({ user: null, ready: true });
          await useCart.getState().load();
        }
      } catch {
        set({ user: null, ready: true });
      }
    },
    setUser: (user) => set({ user }),
    login: async (email, password) => enter((await api<{ user: User }>('/auth/login', { method: 'POST', body: { email, password } })).user),
    register: async (input) => enter((await api<{ user: User }>('/auth/register', { method: 'POST', body: input })).user),
    logout: async () => {
      await api('/auth/logout', { method: 'POST' });
      leave();
      await useCart.getState().load();
    },
  };
});
