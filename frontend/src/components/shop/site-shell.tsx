import { connection } from 'next/server';
import { CartDrawer } from '@/components/shop/cart-drawer';
import { SiteFooter } from '@/components/shop/site-footer';
import { SiteHeader } from '@/components/shop/site-header';
import { getSettings, serverGet } from '@/lib/api/server';
import type { Taxonomy } from '@/types/api';

export async function SiteShell({ children }: { children: React.ReactNode }) {
  // Rendu à la demande : une page ne doit pas figer au build des données qui vivent en base.
  await connection();
  const [settings, categories] = await Promise.all([getSettings(), serverGet<Taxonomy[]>('/categories').catch(() => null)]);
  const visible = (categories ?? []).filter((c) => c.productCount > 0);
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader settings={settings} categories={visible} />
      <main id="contenu" className="flex-1">
        {children}
      </main>
      <SiteFooter settings={settings} categories={visible} />
      <CartDrawer />
    </div>
  );
}
