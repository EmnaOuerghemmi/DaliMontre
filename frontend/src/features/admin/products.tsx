'use client';

import { Pencil, Plus, Trash2, Watch } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { AdminPage, Tag } from '@/components/admin/admin-page';
import { DataTable } from '@/components/admin/data-table';
import { MoreFilters, SearchFilter, SelectFilter } from '@/components/admin/filters';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Price } from '@/components/shared/price';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useApi } from '@/hooks/use-api';
import { useQueryState } from '@/hooks/use-query-state';
import { api, errorMessage } from '@/lib/api/client';
import type { AdminProduct, AdminTaxonomy } from '@/types/admin';
import type { Paginated } from '@/types/api';

const LOW_STOCK = 5;
const FILTERS = ['q', 'categoryId', 'brandId', 'status', 'stock'];

export function AdminProducts() {
  const { get, set, toApi } = useQueryState();
  const result = useApi<Paginated<AdminProduct>>(`/admin/products?${toApi([...FILTERS, 'sort', 'page'], { limit: '20' })}`);
  const categories = useApi<AdminTaxonomy[]>('/admin/categories');
  const brands = useApi<AdminTaxonomy[]>('/admin/brands');
  const filtered = FILTERS.some(get);
  const options = (list: AdminTaxonomy[] | null) => (list ?? []).map((x) => [x.id, x.name] as const);
  const create = (
    <Button asChild>
      <Link href="/admin/produits/nouveau">
        <Plus /> Nouveau produit
      </Link>
    </Button>
  );
  return (
    <AdminPage title="Produits" actions={create}>
      <DataTable
        result={result}
        unit={['produit']}
        onPage={(page) => set({ page: String(page) })}
        filters={
          <>
            <SearchFilter value={get('q')} onChange={(q) => set({ q })} placeholder="Nom ou référence" />
            <MoreFilters active={['categoryId', 'brandId', 'status', 'stock', 'sort'].filter(get).length}>
              <SelectFilter label="Catégorie" allLabel="Toutes les catégories" value={get('categoryId')} options={options(categories.data)} onChange={(categoryId) => set({ categoryId })} className="w-52" />
              <SelectFilter label="Marque" allLabel="Toutes les marques" value={get('brandId')} options={options(brands.data)} onChange={(brandId) => set({ brandId })} />
              <SelectFilter label="Visibilité" allLabel="Publiés et brouillons" value={get('status')} options={[['published', 'Publiés'], ['draft', 'Brouillons']]} onChange={(status) => set({ status })} className="w-52" />
              <SelectFilter label="Stock" allLabel="Tous les stocks" value={get('stock')} options={[['in', 'En stock'], ['low', 'Stock bas'], ['out', 'Épuisés']]} onChange={(stock) => set({ stock })} className="w-40" />
              <SelectFilter label="Trier par" value={get('sort')} options={[['newest', 'Plus récents'], ['name', 'Nom'], ['price_asc', 'Prix croissant'], ['price_desc', 'Prix décroissant'], ['stock', 'Stock croissant']]} onChange={(sort) => set({ sort })} />
            </MoreFilters>
          </>
        }
        empty={{ icon: Watch, title: filtered ? 'Aucun produit ne correspond' : 'Aucun produit', text: filtered ? 'Modifiez les filtres ou la recherche.' : 'Créez votre premier produit pour ouvrir la boutique.', action: filtered ? undefined : create }}
        columns={[
          {
            header: 'Produit',
            cell: (p) => (
              <div className="flex items-center gap-3">
                <span className="relative size-14 shrink-0 overflow-hidden rounded-sm bg-mist">{p.images[0] && <Image src={p.images[0].url} alt="" fill sizes="56px" className="object-cover" />}</span>
                <span>
                  <Link href={`/admin/produits/${p.id}`} className="font-medium whitespace-normal text-navy underline underline-offset-4">
                    {p.name}
                  </Link>
                  <span className="block text-sm text-muted-foreground">{p.sku}</span>
                </span>
              </div>
            ),
          },
          {
            header: 'Classement',
            cell: (p) => (
              <>
                {p.categoryName}
                <span className="block text-sm text-muted-foreground">{p.brandName}</span>
              </>
            ),
          },
          { header: 'Prix', cell: (p) => <Price price={p.price} effectivePrice={p.salePrice ?? p.price} className="flex-col" /> },
          { header: 'Stock', cell: (p) => <Tag tone={p.stock === 0 ? 'bad' : p.stock <= LOW_STOCK ? 'warn' : 'neutral'}>{p.stock === 0 ? 'Épuisé' : p.stock}</Tag> },
          { header: 'Publié', cell: (p) => <PublishSwitch key={String(p.isPublished)} product={p} onChange={result.reload} /> },
          {
            header: 'Actions',
            align: 'right',
            card: 'corner',
            cell: (p) => (
              <div className="flex justify-end">
                <Button size="icon-sm" variant="ghost" asChild>
                  <Link href={`/admin/produits/${p.id}`} aria-label={`Modifier ${p.name}`}>
                    <Pencil />
                  </Link>
                </Button>
                <DeleteProduct product={p} onDeleted={result.reload} trigger={<Button size="icon-sm" variant="ghost" aria-label={`Supprimer ${p.name}`}><Trash2 /></Button>} />
              </div>
            ),
          },
        ]}
      />
    </AdminPage>
  );
}

function PublishSwitch({ product, onChange }: { product: AdminProduct; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Switch
      checked={product.isPublished}
      disabled={busy}
      aria-label={`Publier ${product.name}`}
      onCheckedChange={async (isPublished) => {
        setBusy(true);
        try {
          await api(`/admin/products/${product.id}/publication`, { method: 'PATCH', body: { isPublished } });
          toast.success(isPublished ? 'Produit publié' : 'Produit retiré de la boutique');
          onChange();
        } catch (error) {
          toast.error(errorMessage(error));
        } finally {
          setBusy(false);
        }
      }}
    />
  );
}

export const DeleteProduct = ({ product, trigger, onDeleted }: { product: Pick<AdminProduct, 'id' | 'name'>; trigger: React.ReactNode; onDeleted: () => void }) => (
  <ConfirmDialog
    trigger={trigger}
    title={`Supprimer « ${product.name} » ?`}
    description="Le produit, ses images et ses avis sont supprimés définitivement. Les commandes passées gardent leur détail. Pour le masquer seulement, retirez-le de la publication."
    confirmLabel="Supprimer le produit"
    destructive
    onConfirm={async () => {
      await api(`/admin/products/${product.id}`, { method: 'DELETE' });
      toast.success('Produit supprimé');
      onDeleted();
    }}
  />
);
