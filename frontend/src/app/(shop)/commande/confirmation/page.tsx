import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Confirmation } from '@/features/checkout/confirmation';

export const metadata: Metadata = { title: 'Commande enregistrée', robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ numero?: string }> }) {
  const { numero } = await searchParams;
  if (typeof numero !== 'string' || !/^[A-Z0-9-]{5,30}$/.test(numero)) redirect('/');
  return (
    <div className="container-page pt-14">
      <Confirmation number={numero} />
    </div>
  );
}
