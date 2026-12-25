'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const LINKS = [
  ['/compte', '', 'Aperçu'],
  ['/compte/commandes', 'Mes ', 'commandes'],
  ['/compte/favoris', 'Mes ', 'favoris'],
  ['/compte/adresses', 'Mes ', 'adresses'],
  ['/compte/profil', 'Mon ', 'profil'],
] as const;

export function AccountNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Mon compte" className="max-lg:border-b">
      <ul className="flex max-sm:justify-between sm:gap-6 lg:grid lg:gap-1">
        {LINKS.map(([href, owner, label]) => {
          const active = href === '/compte' ? pathname === href : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? 'page' : undefined} className={cn('block border-transparent py-3 whitespace-nowrap text-navy max-sm:text-[.95rem] max-sm:first-letter:uppercase max-[359px]:text-[.8rem] lg:py-2.5 max-lg:border-b-2 lg:border-l-2 lg:pl-4 lg:hover:border-input', active && 'border-orange font-medium lg:hover:border-orange')}>
                <span className="max-sm:hidden">{owner}</span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
