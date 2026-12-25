'use client';

import { Bell, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { errorMessage } from '@/lib/api/client';
import { formatRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useNotifications } from '@/stores/notifications';
import type { AppNotification } from '@/types/api';

export function NotificationBell({ className }: { className?: string }) {
  const { items, unread, load, markRead, markAllRead, remove } = useNotifications();
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const run = (action: Promise<void>) => action.catch((e) => toast.error(errorMessage(e)));

  const follow = (n: AppNotification) => {
    void run(markRead(n.id));
    if (n.link) {
      setOpen(false);
      router.push(n.link);
    }
  };

  return (
    <Popover open={open} onOpenChange={(next) => { setOpen(next); if (next) void load(); }}>
      <PopoverTrigger className={cn('relative grid size-11 shrink-0 max-[359px]:size-9 place-items-center rounded-full hover:bg-mist', className)} aria-label={unread ? `Notifications, ${unread} non lues` : 'Notifications'}>
        <Bell className="size-5" />
        {unread > 0 && <CountBadge value={unread} />}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h2 className="text-lg">Notifications</h2>
          {unread > 0 && (
            <button type="button" className="-my-2 py-2 text-sm text-navy underline underline-offset-4" onClick={() => void run(markAllRead())}>
              Tout marquer comme lu
            </button>
          )}
        </div>
        {items.length === 0 ? (
          <p className="px-4 py-10 text-center text-muted-foreground">Aucune notification. Les étapes de vos commandes s’afficheront ici.</p>
        ) : (
          <ul className="max-h-[26rem] divide-y overflow-y-auto overscroll-contain">
            {items.map((n) => (
              <li key={n.id} className={cn('flex items-start gap-1 pr-2', !n.readAt && 'bg-mist')}>
                <button type="button" onClick={() => follow(n)} className="flex-1 px-4 py-3 text-left">
                  <span className="flex items-center gap-2 font-medium text-navy">
                    {!n.readAt && <span className="size-2 shrink-0 rounded-full bg-orange" aria-label="Non lue" />}
                    {n.title}
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-sm text-muted-foreground">{n.message}</span>
                  <time dateTime={n.createdAt} className="mt-1 block text-sm text-muted-foreground">{formatRelative(n.createdAt)}</time>
                </button>
                <button type="button" onClick={() => void run(remove(n.id))} className="mt-2 grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-white hover:text-destructive" aria-label={`Supprimer : ${n.title}`}>
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}

export const CountBadge = ({ value }: { value: number }) => (
  <span className="absolute top-0.5 right-0 grid h-5 min-w-5 place-items-center rounded-full bg-orange px-1 text-xs font-semibold text-ink tabular-nums">{value > 99 ? '99+' : value}</span>
);
