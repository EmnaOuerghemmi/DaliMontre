import Link from 'next/link';
import { Logo } from '@/components/shared/logo';
import { formatPrice } from '@/lib/format';
import type { StoreSettings, Taxonomy } from '@/types/api';

export function SiteFooter({ settings: s, categories }: { settings: StoreSettings; categories: Taxonomy[] }) {
  const socials = [
    [s.instagramUrl, 'Instagram'],
    [s.facebookUrl, 'Facebook'],
    [s.tiktokUrl, 'TikTok'],
  ].filter((x): x is [string, string] => !!x[0]);
  return (
    <footer className="mt-16 bg-navy lg:mt-24 text-white/80">
      <div className="container-page grid grid-cols-2 gap-x-6 gap-y-10 py-12 md:grid-cols-3 lg:gap-x-8 lg:py-16 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="col-span-full lg:col-span-1">
          <Logo settings={s} className="text-[1.75rem] text-white" />
          <p className="mt-5 max-w-xs">
            Livraison dans les 24 gouvernorats{Number(s.shippingFee) > 0 && ` pour ${formatPrice(s.shippingFee)}`}. Vous payez en espèces, à la réception.
          </p>
          {socials.length > 0 && (
            <ul className="mt-5 flex gap-5">
              {socials.map(([href, label]) => (
                <li key={label}>
                  <a href={href} target="_blank" rel="noopener noreferrer" className="text-white underline underline-offset-4 hover:decoration-orange">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Column title="Boutique" links={[['/femme', 'Femme'], ['/homme', 'Homme'], ...categories.map((c): [string, string] => [`/catalogue/${c.slug}`, c.name])]} />
        <Column title="Aide" links={[['/suivi-commande', 'Suivre une commande'], ['/pages/livraison', 'Livraison et paiement'], ['/pages/retours', 'Retours et remboursements'], ['/contact', 'Contact'], ['/communaute', 'Communauté']]} />
        <Column title="Informations" links={[['/pages/conditions-generales', 'Conditions de vente'], ['/pages/confidentialite', 'Confidentialité'], ['/pages/mentions-legales', 'Mentions légales']]} />
      </div>
      <div className="border-t border-white/15">
        <p className="container-page py-5 text-sm">
          © {new Date().getFullYear()} {s.storeName}
        </p>
      </div>
    </footer>
  );
}

const Column = ({ title, links }: { title: string; links: [string, string][] }) => (
  <nav aria-label={title}>
    <h2 className="font-display text-lg text-white">{title}</h2>
    <ul className="mt-3 grid gap-0.5">
      {links.map(([href, label]) => (
        <li key={href}>
          <Link href={href} className="inline-block py-1.5 hover:text-white hover:underline hover:underline-offset-4">
            {label}
          </Link>
        </li>
      ))}
    </ul>
  </nav>
);
