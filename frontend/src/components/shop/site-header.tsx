'use client';

import { Heart, LayoutDashboard, LogOut, Menu, Search, ShoppingBag, User as UserIcon, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Logo } from '@/components/shared/logo';
import { CountBadge, NotificationBell } from '@/components/shared/notification-bell';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { useAuth } from '@/stores/auth';
import { useCart } from '@/stores/cart';
import { useWishlist } from '@/stores/wishlist';
import type { StoreSettings, Taxonomy } from '@/types/api';

const NAV = [
  { href: '/femme', label: 'Femme' },
  { href: '/homme', label: 'Homme' },
];

const iconButton = 'relative grid size-11 shrink-0 max-[359px]:size-9 place-items-center rounded-full hover:bg-mist';

export function SiteHeader({ settings, categories }: { settings: StoreSettings; categories: Taxonomy[] }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { user, ready } = useAuth();
  const count = useCart((s) => s.cart?.count ?? 0);
  const openCart = useCart((s) => s.setOpen);
  const saved = useWishlist((s) => s.items?.length ?? 0);
  const links = [...NAV, ...categories.slice(0, 2).map((c) => ({ href: `/catalogue/${c.slug}`, label: c.name })), { href: '/catalogue', label: 'Tout voir' }, { href: '/communaute', label: 'Communauté' }];

  return (
    <header className="sticky top-0 z-40 border-b bg-white">
      <a href="#contenu" className="sr-only z-50 bg-navy px-4 py-2 text-white focus:not-sr-only focus:absolute">
        Aller au contenu
      </a>
      <div className="container-page flex h-16 items-center gap-1 min-[360px]:gap-2 sm:h-[4.5rem] lg:gap-8">
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger className={cn(iconButton, '-ml-2 lg:hidden')} aria-label="Ouvrir le menu">
            <Menu className="size-6" />
          </SheetTrigger>
          <SheetContent side="left" className="w-[85vw] max-w-sm">
            <SheetHeader className="border-b">
              <SheetTitle className="font-normal text-navy">
                <Logo settings={settings} />
              </SheetTitle>
            </SheetHeader>
            <nav aria-label="Menu principal" className="flex flex-col overflow-y-auto px-4">
              {[...NAV, ...categories.map((c) => ({ href: `/catalogue/${c.slug}`, label: c.name })), { href: '/catalogue', label: 'Tout voir' }, { href: '/communaute', label: 'Communauté' }, { href: '/suivi-commande', label: 'Suivre une commande' }].map((l) => (
                <Link key={l.href} href={l.href} onClick={() => setMenuOpen(false)} className="border-b py-3.5 font-display text-xl text-navy last:border-0">
                  {l.label}
                </Link>
              ))}
            </nav>
          </SheetContent>
        </Sheet>

        <Link href="/" className="min-w-0 text-navy lg:shrink-0" aria-label={`${settings.storeName}, accueil`}>
          <Logo settings={settings} className="align-middle sm:text-[1.6rem] max-[359px]:text-xl" />
        </Link>

        <nav aria-label="Navigation principale" className="hidden flex-1 items-center gap-5 lg:flex xl:gap-7">
          {links.map((l, i) => {
            const active = l.href === '/catalogue' ? pathname === l.href : pathname.startsWith(l.href);
            return (
              <Link key={l.href} href={l.href} aria-current={active ? 'page' : undefined} className={cn('border-b-2 border-transparent py-1 whitespace-nowrap text-navy transition-colors hover:border-input', active && 'border-orange hover:border-orange', i === NAV.length + 1 && 'max-xl:hidden')}>
                {l.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex shrink-0 items-center">
          <button type="button" className={iconButton} aria-expanded={searchOpen} aria-label={searchOpen ? 'Fermer la recherche' : 'Rechercher'} onClick={() => setSearchOpen((v) => !v)}>
            {searchOpen ? <X className="size-5" /> : <Search className="size-5" />}
          </button>
          {user && <NotificationBell />}
          <Link href="/compte/favoris" className={cn(iconButton, 'max-sm:hidden')} aria-label={saved ? `Favoris, ${saved}` : 'Favoris'}>
            <Heart className="size-5" />
            {saved > 0 && <CountBadge value={saved} />}
          </Link>
          {user ? (
            <AccountMenu />
          ) : (
            <Link href="/connexion" className={cn(iconButton, !ready && 'opacity-40')} aria-label="Se connecter">
              <UserIcon className="size-5" />
            </Link>
          )}
          <button type="button" className={cn(iconButton, '-mr-2')} onClick={() => openCart(true)} aria-label={`Panier, ${count} article${count > 1 ? 's' : ''}`} data-testid="cart-button">
            <ShoppingBag className="size-5" />
            {count > 0 && <CountBadge value={count} />}
          </button>
        </div>
      </div>
      {searchOpen && <SearchBar onDone={() => setSearchOpen(false)} />}
    </header>
  );
}

function SearchBar({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  return (
    <form
      role="search"
      className="border-t bg-white"
      onSubmit={(e) => {
        e.preventDefault();
        const q = String(new FormData(e.currentTarget).get('q')).trim();
        if (!q) return;
        router.push(`/recherche?q=${encodeURIComponent(q)}`);
        onDone();
      }}
      onKeyDown={(e) => e.key === 'Escape' && onDone()}
    >
      <div className="container-page flex items-center gap-3 py-4">
        <Search className="size-5 shrink-0 text-muted-foreground max-sm:hidden" aria-hidden="true" />
        <input name="q" autoFocus maxLength={100} aria-label="Rechercher un produit" placeholder="Nom, marque ou référence" className="h-11 min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-muted-foreground" />
        <button type="submit" className="h-11 shrink-0 rounded-md bg-navy px-4 sm:px-5 font-medium text-white hover:bg-slate">
          Rechercher
        </button>
      </div>
    </form>
  );
}

function AccountMenu() {
  const { user, logout } = useAuth();
  const router = useRouter();
  if (!user) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={iconButton} aria-label="Mon compte" data-testid="account-menu">
        <span className="grid size-8 place-items-center rounded-full bg-navy text-sm font-medium text-white">{user.firstName.charAt(0).toUpperCase()}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <span className="block font-medium text-navy">
            {user.firstName} {user.lastName}
          </span>
          <span className="block truncate text-sm text-muted-foreground">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {user.role === 'ADMIN' && (
          <DropdownMenuItem asChild>
            <Link href="/admin">
              <LayoutDashboard /> Back-office
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <Link href="/compte/commandes">
            <ShoppingBag /> Mes commandes
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/compte/favoris">
            <Heart /> Mes favoris
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/compte/profil">
            <UserIcon /> Mon profil
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() =>
            void logout()
              .then(() => {
                toast.success('Vous êtes déconnecté');
                router.push('/');
              })
              .catch(() => toast.error('La déconnexion a échoué. Réessayez.'))
          }
        >
          <LogOut /> Me déconnecter
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
