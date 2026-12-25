import type { Metadata } from 'next';
import { Addresses } from '@/features/account/addresses';

export const metadata: Metadata = { title: 'Mes adresses' };

export default function Page() {
  return <Addresses />;
}
