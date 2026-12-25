import type { Metadata } from 'next';
import { MyOrder } from '@/features/orders/my-order';

type Props = { params: Promise<{ numero: string }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: `Commande ${(await params).numero}` });

export default async function Page({ params }: Props) {
  return <MyOrder number={(await params).numero} />;
}
