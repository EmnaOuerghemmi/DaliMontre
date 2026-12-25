'use client';

import { Boxes, ExternalLink, LayoutDashboard, LogOut, type LucideIcon, Mail, Menu, MessagesSquare, Settings, ShoppingCart, Star, Tags, Users, Watch } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Suspense, useState } from 'react';
import { toast } from 'sonner';
import { Logo } from '@/components/shared/logo';
import { NotificationBell } from '@/components/shared/notification-bell';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { useAuth } from '@/stores/auth';
import type { StoreSettings } from '@/types/api';

const NAV: { title: string; links: { href: string; label: string; icon: LucideIcon }[] }[] = [
  {
    title: 'Ventes',
    links: [
      { href: '/admin', label: 'Tableau de bord', icon: LayoutDashboard },
      { href: '/admin/commandes', label: 'Commandes', icon: ShoppingCart },
      { href: '/admin/clients', label: 'Clients', icon: Users },
    ],
  },
  {
    title: 'Catalogue',
    links: [
      { href: '/admin/produits', label: 'Produits', icon: Watch },
      { href: '/admin/categories', label: 'Catégories', icon: Boxes },
      { href: '/admin/marques', label: 'Marques', icon: Tags },
    ],
  },
  {
    title: 'Modération',
    links: [
      { href: '/admin/avis', label: 'Avis', icon: Star },
      { href: '/admin/communaute', label: 'Communauté', icon: MessagesSquare },
    ],
  },
  {
    title: 'Boutique',
    links: [
      { href: '/admin/emails', label: 'Emails', icon: Mail },
      { href: '/admin/parametres', label: 'Paramètres', icon: Settings },
    ],
  },
];

function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Back-office" className="grid gap-6 px-3">
      {NAV.map((group) => (
        <div key={group.title}>
          <p className="mb-1.5 px-3 text-sm text-white/55">{group.title}</p>
          <ul>
            {group.links.map(({ href, label, icon: Icon }) => {
              const active = href === '/admin' ? pathname === href : pathname.startsWith(href);
              return (
                <li key={href}>
                  <Link href={href} onClick={onNavigate} aria-current={active ? 'page' : undefined} className={cn('flex h-10 items-center gap-3 rounded-md px-3 text-white/80 hover:bg-white/8 hover:text-white', active && 'bg-white/12 font-medium text-white')}>
                    <Icon className={cn('size-4.5', active && 'text-orange')} aria-hidden="true" />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function AdminShell({ settings, children }: { settings: Pick<StoreSettings, 'storeName' | 'logoUrl'>; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const router = useRouter();
  const brand = (
    <Link href="/admin" className="px-6 text-white">
      <Logo settings={settings} />
    </Link>
  );
  const signOut = () =>
    logout()
      .then(() => router.replace('/admin/connexion'))
      .catch(() => toast.error('La déconnexion a échoué. Réessayez.'));

  return (
    <div className="min-h-dvh bg-mist text-[.95rem] lg:pl-60">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col gap-7 overflow-y-auto bg-ink py-6 lg:flex">
        {brand}
        <AdminNav />
      </aside>
      <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-white px-4 lg:px-8">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger className="-ml-2 grid size-11 place-items-center rounded-full hover:bg-mist lg:hidden" aria-label="Ouvrir le menu">
            <Menu className="size-5" />
          </SheetTrigger>
          <SheetContent side="left" className="w-64 gap-4 overflow-y-auto border-0 bg-ink pb-6 text-white">
            <SheetHeader className="pb-0">
              <SheetTitle className="font-normal text-white">
                <Logo settings={settings} />
              </SheetTitle>
              <SheetDescription className="sr-only">Menu du back-office</SheetDescription>
            </SheetHeader>
            <AdminNav onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
        <Link href="/" className="inline-flex items-center gap-1.5 text-navy hover:underline">
          Voir la boutique <ExternalLink className="size-3.5" aria-hidden="true" />
        </Link>
        <div className="ml-auto flex items-center gap-1">
          <NotificationBell />
          <span className="px-2 text-navy max-sm:hidden">
            {user?.firstName} {user?.lastName}
          </span>
          <button type="button" onClick={() => void signOut()} className="grid size-11 place-items-center rounded-full text-navy hover:bg-mist" aria-label="Me déconnecter">
            <LogOut className="size-4.5" />
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-7xl p-4 pb-16 lg:p-8">
        <Suspense>{children}</Suspense>
      </main>
    </div>
  );
}
