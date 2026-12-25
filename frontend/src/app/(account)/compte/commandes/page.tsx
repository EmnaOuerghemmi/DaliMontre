import type { Metadata } from 'next';
import { AccountTitle } from '@/features/account/account-title';
import { MyOrders } from '@/features/orders/my-orders';

export const metadata: Metadata = { title: 'Mes commandes' };

export default function Page() {
  return (
    <>
      <AccountTitle title="Mes commandes" />
      <MyOrders />
    </>
  );
}
