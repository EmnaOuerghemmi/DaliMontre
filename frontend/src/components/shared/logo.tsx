import Image from 'next/image';
import { cn } from '@/lib/utils';
import type { StoreSettings } from '@/types/api';

/** Un D qui est aussi un boîtier de montre : l'aiguille le traverse pour marquer l'heure. Mêmes tracés que `public/brand`. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 33 40" className={cn('h-[1.4em] w-auto shrink-0', className)} aria-hidden="true">
      <path
        fill="currentColor"
        d="M0 0H13A20 20 0 0 1 24.99 3.99L19.61 8.34A13.4 13.4 0 0 0 13 6.60H6.6V33.40H13A13.4 13.4 0 0 0 25.78 15.96L31.15 11.61A20 20 0 0 1 13 40H0Z"
      />
      <path className="fill-orange" d="M14.03 15.82L26.77 5.50A20 20 0 0 1 30.05 9.54L17.30 19.87A4.3 4.3 0 1 1 14.03 15.82Z" />
    </svg>
  );
}

/**
 * Logo de la boutique. Une image envoyée dans les paramètres le remplace ; sinon le nom enregistré suit le symbole,
 * avec un second mot plus léger quand il porte une majuscule (DaliStore).
 */
export function Logo({ settings, className }: { settings: Pick<StoreSettings, 'storeName' | 'logoUrl'>; className?: string }) {
  if (settings.logoUrl) return <Image src={settings.logoUrl} alt={settings.storeName} width={160} height={40} className={cn('h-10 w-auto max-w-full object-contain', className)} />;
  const [first, ...rest] = settings.storeName.split(/(?<=\p{Ll})(?=\p{Lu})/u);
  return (
    <span className={cn('inline-flex max-w-full items-center gap-[.4em] font-display text-2xl leading-none tracking-tight whitespace-nowrap', className)}>
      <LogoMark />
      <span className="truncate py-1">
        <span className="font-medium">{first}</span>
        {rest.join('')}
      </span>
    </span>
  );
}
