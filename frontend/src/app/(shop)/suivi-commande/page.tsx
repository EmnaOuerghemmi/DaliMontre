import type { Metadata } from 'next';
import { TrackOrder } from '@/features/orders/track-order';

export const metadata: Metadata = { title: 'Suivre une commande' };

export default function Page() {
  return (
    <div className="container-page pt-14">
      <h1 className="text-[clamp(2.25rem,1.6rem+2.4vw,3.5rem)] leading-none">Suivre une commande</h1>
      <p className="mt-4 mb-10 max-w-xl text-lg text-muted-foreground">Le numéro figure sur la page de confirmation et dans vos emails.</p>
      <TrackOrder />
    </div>
  );
}
