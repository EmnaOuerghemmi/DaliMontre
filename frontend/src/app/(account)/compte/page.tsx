'use client';

import Link from 'next/link';
import { AccountTitle } from '@/features/account/account-title';
import { MyOrders } from '@/features/orders/my-orders';
import { useAuth } from '@/stores/auth';

export default function AccountPage() {
  const user = useAuth((s) => s.user);
  return (
    <>
      <AccountTitle title={`Bonjour ${user?.firstName ?? ''}`} />
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-2xl">Dernières commandes</h2>
        <Link href="/compte/commandes" className="text-navy underline underline-offset-4">
          Toutes mes commandes
        </Link>
      </div>
      <MyOrders limit={3} paginated={false} />
    </>
  );
}
