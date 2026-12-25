import { Compass } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { EmptyState } from '@/components/shared/states';
import { SiteShell } from '@/components/shop/site-shell';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Page introuvable' };

export default function NotFound() {
  return (
    <SiteShell>
      <EmptyState
        className="min-h-[60vh] justify-center"
        icon={Compass}
        title="Cette page n’existe pas"
        action={
          <Button asChild>
            <Link href="/catalogue">Voir le catalogue</Link>
          </Button>
        }
      >
        Le lien est peut-être ancien, ou l’article n’est plus en vente.
      </EmptyState>
    </SiteShell>
  );
}
