'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';

const TABS = [
  ['/connexion', 'Connexion'],
  ['/inscription', 'Créer un compte'],
] as const;

/** Titre de la page et passage de la connexion à l'inscription, en gardant la page demandée au départ. */
export function AuthTabs() {
  const pathname = usePathname();
  const next = useSearchParams().get('suite');
  const box = 'border-b-[3px] pb-2 font-display text-xl leading-tight whitespace-nowrap min-[360px]:text-2xl sm:text-[1.7rem]';
  return (
    <div className="flex gap-4 min-[360px]:gap-5 sm:gap-7">
      {TABS.map(([href, label]) =>
        href === pathname ? (
          <h1 key={href} className={`${box} border-orange`}>
            {label}
          </h1>
        ) : (
          <Link key={href} href={next ? `${href}?suite=${encodeURIComponent(next)}` : href} className={`${box} border-transparent text-muted-foreground transition-colors hover:border-input hover:text-navy`}>
            {label}
          </Link>
        ),
      )}
    </div>
  );
}
