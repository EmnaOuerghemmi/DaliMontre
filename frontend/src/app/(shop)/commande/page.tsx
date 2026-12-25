import type { Metadata } from 'next';
import { Checkout } from '@/features/checkout/checkout-form';

export const metadata: Metadata = { title: 'Passer la commande', robots: { index: false } };

export default function CheckoutPage() {
  return (
    <div className="container-page pt-12">
      <h1 className="mb-10 text-[clamp(2.25rem,1.6rem+2.4vw,3.5rem)] leading-none">Passer la commande</h1>
      <Checkout />
    </div>
  );
}
