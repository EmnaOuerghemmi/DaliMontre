import { Prisma } from '@prisma/client';
import type { Db } from '../../prisma/prisma.service';

/** Verrouille les produits jusqu'à la fin de la transaction, toujours dans le même ordre pour éviter les interblocages. */
export async function lockProducts(tx: Db, productIds: string[]) {
  const ids = [...new Set(productIds)].sort();
  if (!ids.length) return;
  await tx.$queryRaw`SELECT id FROM "Product" WHERE id IN (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))}) ORDER BY id FOR UPDATE`;
}

/** Avec des variantes, le stock du produit est la somme de ses variantes actives. */
export async function syncProductStock(tx: Db, productId: string) {
  const { _sum } = await tx.productVariant.aggregate({ where: { productId, isActive: true }, _sum: { stock: true } });
  await tx.product.update({ where: { id: productId }, data: { stock: _sum.stock ?? 0 } });
}
