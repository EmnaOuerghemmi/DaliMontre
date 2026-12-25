'use client';

import { create } from 'zustand';
import { api } from '@/lib/api/client';
import type { AppNotification, Paginated } from '@/types/api';

type Page = Paginated<AppNotification> & { unread: number };

interface NotificationsState {
  items: AppNotification[];
  unread: number;
  load: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  remove: (id: string) => Promise<void>;
  reset: () => void;
}

export const useNotifications = create<NotificationsState>((set, get) => ({
  items: [],
  unread: 0,
  load: async () => {
    try {
      const { items, unread } = await api<Page>('/notifications', { query: { limit: 15 } });
      set({ items, unread });
    } catch {
      // Conserve la dernière liste connue ; le prochain rafraîchissement réessaiera.
    }
  },
  markRead: async (id) => {
    if (get().items.find((n) => n.id === id)?.readAt) return;
    await api(`/notifications/${id}/read`, { method: 'POST' });
    await get().load();
  },
  markAllRead: async () => {
    await api('/notifications/read-all', { method: 'POST' });
    await get().load();
  },
  remove: async (id) => {
    await api(`/notifications/${id}`, { method: 'DELETE' });
    await get().load();
  },
  reset: () => set({ items: [], unread: 0 }),
}));
