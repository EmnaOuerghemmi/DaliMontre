'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { AdminPage, Panel } from '@/components/admin/admin-page';
import { SelectFilter } from '@/components/admin/filters';
import { applyServerError, Field, SubmitButton } from '@/components/shared/field';
import { ImageUploader, type PickedImage } from '@/components/shared/image-uploader';
import { ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useApi } from '@/hooks/use-api';
import { api } from '@/lib/api/client';
import { amount, optionalAmount, optionalText, text } from '@/lib/validation/schemas';
import type { AdminProduct, AdminTaxonomy } from '@/types/admin';
import { DeleteProduct } from './products';

const sku = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]{1,39}$/, 'Lettres, chiffres, tirets et points, 2 à 40 caractères.');
const stock = z.string().trim().regex(/^\d{1,6}$/, 'Nombre entier attendu.');

const schema = z
  .object({
    name: text(150),
    slug: optionalText(80),
    description: text(5000),
    sku,
    gender: z.enum(['WOMEN', 'MEN', 'UNISEX']),
    price: amount.refine((v) => Number(v) > 0, 'Le prix doit être supérieur à zéro.'),
    salePrice: optionalAmount,
    stock,
    categoryId: z.string().min(1, 'Choisissez une catégorie.'),
    brandId: z.string().min(1, 'Choisissez une marque.'),
    isPublished: z.boolean(),
    specs: z.array(z.object({ label: text(60), value: text(120) })).max(20),
    images: z.array(z.custom<PickedImage>()).max(10),
    variants: z
      .array(
        z.object({
          variantId: z.string().optional(),
          name: text(80),
          colorHex: z.string().regex(/^(#[0-9a-fA-F]{6})?$/, 'Couleur au format #RRGGBB.'),
          sku,
          priceDelta: amount,
          stock,
          isActive: z.boolean(),
        }),
      )
      .max(30),
  })
  .refine((v) => !v.salePrice || (Number(v.salePrice) > 0 && Number(v.salePrice) < Number(v.price)), { path: ['salePrice'], message: 'Le prix promotionnel doit être inférieur au prix.' });
type Values = z.input<typeof schema>;

const toValues = (p?: AdminProduct): Values => ({
  name: p?.name ?? '',
  slug: p?.slug ?? '',
  description: p?.description ?? '',
  sku: p?.sku ?? '',
  gender: p?.gender ?? 'UNISEX',
  price: p?.price.replace('.', ',') ?? '',
  salePrice: p?.salePrice?.replace('.', ',') ?? '',
  stock: String(p?.stock ?? 0),
  categoryId: p?.categoryId ?? '',
  brandId: p?.brandId ?? '',
  isPublished: p?.isPublished ?? false,
  specs: p?.specs ?? [],
  images: p?.images ?? [],
  variants: p?.variants.map((v) => ({ variantId: v.id, name: v.name, colorHex: v.colorHex ?? '', sku: v.sku, priceDelta: v.priceDelta.replace('.', ','), stock: String(v.stock), isActive: v.isActive })) ?? [],
});

const back = { href: '/admin/produits', label: 'Produits' };

export function NewProduct() {
  return <WithLists>{(lists) => <ProductForm {...lists} />}</WithLists>;
}

export function EditProduct({ id }: { id: string }) {
  const { data, error, reload } = useApi<AdminProduct>(`/admin/products/${id}`);
  const [version, setVersion] = useState(0);
  if (error) {
    return (
      <AdminPage title="Produit" back={back}>
        <ErrorState message={error} onRetry={reload} />
      </AdminPage>
    );
  }
  if (!data) return <Skeleton className="h-96 bg-white" />;
  return (
    <WithLists>
      {(lists) => (
        // Après l'enregistrement, le formulaire repart des données de l'API (identifiants des nouvelles images et variantes).
        <Reloading key={version} id={id} initial={version === 0 ? data : null}>
          {(product) => <ProductForm product={product} {...lists} onSaved={() => setVersion((v) => v + 1)} />}
        </Reloading>
      )}
    </WithLists>
  );
}

function Reloading({ id, initial, children }: { id: string; initial: AdminProduct | null; children: (product: AdminProduct) => React.ReactNode }) {
  const { data } = useApi<AdminProduct>(initial ? null : `/admin/products/${id}`);
  const product = initial ?? data;
  return product ? children(product) : <Skeleton className="h-96 bg-white" />;
}

interface Lists {
  categories: AdminTaxonomy[];
  brands: AdminTaxonomy[];
}

function WithLists({ children }: { children: (lists: Lists) => React.ReactNode }) {
  const categories = useApi<AdminTaxonomy[]>('/admin/categories');
  const brands = useApi<AdminTaxonomy[]>('/admin/brands');
  const error = categories.error ?? brands.error;
  if (error) {
    return (
      <ErrorState
        message={error}
        onRetry={() => {
          categories.reload();
          brands.reload();
        }}
      />
    );
  }
  if (!categories.data || !brands.data) return <Skeleton className="h-96 bg-white" />;
  return children({ categories: categories.data, brands: brands.data });
}

function ProductForm({ product, categories, brands, onSaved }: { product?: AdminProduct; onSaved?: () => void } & Lists) {
  const router = useRouter();
  const form = useForm<Values, unknown, z.output<typeof schema>>({ resolver: zodResolver(schema), defaultValues: toValues(product) });
  const { errors, isSubmitting } = form.formState;
  const specs = useFieldArray({ control: form.control, name: 'specs' });
  const variants = useFieldArray({ control: form.control, name: 'variants' });
  const variantValues = useWatch({ control: form.control, name: 'variants' });
  const hasVariants = variants.fields.length > 0;
  const variantStock = variantValues.reduce((sum, v) => sum + (v.isActive ? Number(v.stock) || 0 : 0), 0);

  const save = form.handleSubmit(async ({ variants: rows, images, ...values }) => {
    const body = {
      ...values,
      images: images.map(({ id, publicId, alt }) => ({ ...(id ? { id } : { publicId }), alt: alt ?? null })),
      variants: rows.map(({ variantId, ...v }) => ({ ...v, ...(variantId && { id: variantId }) })),
    };
    try {
      if (product) {
        await api(`/admin/products/${product.id}`, { method: 'PUT', body });
        toast.success('Produit enregistré');
        onSaved?.();
      } else {
        const created = await api<AdminProduct>('/admin/products', { method: 'POST', body });
        toast.success(values.isPublished ? 'Produit créé et publié' : 'Brouillon créé');
        router.replace(`/admin/produits/${created.id}`);
      }
    } catch (error) {
      applyServerError(error, form);
    }
  });

  const select = (name: 'categoryId' | 'brandId', label: string, list: AdminTaxonomy[], href: string) => (
    <Controller
      control={form.control}
      name={name}
      render={({ field }) => (
        <div className="grid gap-1.5">
          <p className="font-medium text-navy">{label}</p>
          <SelectFilter label={label} allLabel="Choisir" className="w-full" value={field.value} options={list.map((x) => [x.id, x.name] as const)} onChange={field.onChange} />
          {errors[name] && (
            <p role="alert" className="text-sm text-destructive">
              {errors[name].message}
            </p>
          )}
          {!list.length && (
            <Link href={href} className="text-sm text-navy underline underline-offset-4">
              Créez-en une d’abord
            </Link>
          )}
        </div>
      )}
    />
  );

  return (
    <form noValidate onSubmit={save}>
      <AdminPage
        back={back}
        title={product?.name ?? 'Nouveau produit'}
        actions={
          <>
            {product?.isPublished && (
              <Button variant="ghost" asChild>
                <Link href={`/produits/${product.slug}`} target="_blank">
                  Voir la fiche <ExternalLink />
                </Link>
              </Button>
            )}
            {product && <DeleteProduct product={product} onDeleted={() => router.replace('/admin/produits')} trigger={<Button type="button" variant="outline">Supprimer</Button>} />}
            <SubmitButton pending={isSubmitting}>{product ? 'Enregistrer' : 'Créer le produit'}</SubmitButton>
          </>
        }
      >
        <div className="grid gap-4 xl:grid-cols-[1.8fr_1fr]">
          <div className="grid content-start gap-4">
            <Panel title="Présentation" className="grid gap-5">
              <Field label="Nom" error={errors.name?.message}>
                <Input {...form.register('name')} />
              </Field>
              <Field label="Description" error={errors.description?.message}>
                <Textarea rows={6} {...form.register('description')} />
              </Field>
              <div className="grid gap-2">
                <p className="font-medium text-navy">Images</p>
                <Controller control={form.control} name="images" render={({ field }) => <ImageUploader max={10} value={field.value} onChange={field.onChange} />} />
                <p className="text-sm text-muted-foreground">JPEG, PNG, WebP ou AVIF, 5 Mo au maximum. La première image est celle du catalogue.</p>
              </div>
            </Panel>

            <Panel
              title="Variantes"
              actions={
                <Button type="button" size="sm" variant="outline" onClick={() => variants.append({ name: '', colorHex: '', sku: '', priceDelta: '0', stock: '0', isActive: true })}>
                  <Plus /> Ajouter une variante
                </Button>
              }
            >
              {!hasVariants ? (
                <p className="text-muted-foreground">Une couleur ou une taille à choisir ? Ajoutez une variante : chacune a sa référence et son stock.</p>
              ) : (
                <ul className="divide-y">
                  {variants.fields.map((row, i) => {
                    const e = errors.variants?.[i];
                    return (
                      <li key={row.id} className="grid gap-4 py-5 first:pt-0 sm:grid-cols-6">
                        <Field label="Nom" error={e?.name?.message} className="sm:col-span-3">
                          <Input placeholder="Cuir marron" {...form.register(`variants.${i}.name`)} />
                        </Field>
                        <Field label="Référence" error={e?.sku?.message} className="sm:col-span-3">
                          <Input {...form.register(`variants.${i}.sku`)} />
                        </Field>
                        <Field label="Stock" error={e?.stock?.message} className="sm:col-span-2">
                          <Input inputMode="numeric" {...form.register(`variants.${i}.stock`)} />
                        </Field>
                        <Field label="Supplément (DT)" error={e?.priceDelta?.message} className="sm:col-span-2">
                          <Input inputMode="decimal" {...form.register(`variants.${i}.priceDelta`)} />
                        </Field>
                        <Field label="Couleur" optional error={e?.colorHex?.message} className="sm:col-span-2">
                          <Input placeholder="#7A4B2A" {...form.register(`variants.${i}.colorHex`)} />
                        </Field>
                        <div className="flex items-center justify-between sm:col-span-6">
                          <Toggle control={form.control} name={`variants.${i}.isActive`} label="En vente" />
                          <Button type="button" size="sm" variant="ghost" onClick={() => variants.remove(i)}>
                            <Trash2 /> Retirer
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>

            <Panel
              title="Caractéristiques"
              actions={
                <Button type="button" size="sm" variant="outline" onClick={() => specs.append({ label: '', value: '' })}>
                  <Plus /> Ajouter une ligne
                </Button>
              }
            >
              {!specs.fields.length ? (
                <p className="text-muted-foreground">Par exemple : Mouvement, Quartz. Diamètre, 36 mm.</p>
              ) : (
                <ul className="grid gap-3">
                  {specs.fields.map((row, i) => (
                    <li key={row.id} className="grid grid-cols-[1fr_auto] items-start gap-3 max-sm:border-b max-sm:pb-4 sm:grid-cols-[1fr_1fr_auto]">
                      <Field label="Intitulé" error={errors.specs?.[i]?.label?.message}>
                        <Input {...form.register(`specs.${i}.label`)} />
                      </Field>
                      <Field label="Valeur" error={errors.specs?.[i]?.value?.message} className="max-sm:order-last max-sm:col-span-2">
                        <Input {...form.register(`specs.${i}.value`)} />
                      </Field>
                      <Button type="button" size="icon" variant="ghost" className="mt-6" aria-label="Retirer la ligne" onClick={() => specs.remove(i)}>
                        <Trash2 />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          <div className="grid content-start gap-4">
            <Panel title="Visibilité">
              <Toggle control={form.control} name="isPublished" label="Publié dans la boutique" />
            </Panel>
            <Panel title="Prix et stock" className="grid gap-5">
              <Field label="Prix (DT)" error={errors.price?.message}>
                <Input inputMode="decimal" placeholder="129,900" {...form.register('price')} />
              </Field>
              <Field label="Prix promotionnel (DT)" optional error={errors.salePrice?.message}>
                <Input inputMode="decimal" {...form.register('salePrice')} />
              </Field>
              {hasVariants ? (
                <p className="text-muted-foreground tabular-nums">Stock total des variantes en vente : {variantStock}</p>
              ) : (
                <Field label="Stock" error={errors.stock?.message}>
                  <Input inputMode="numeric" {...form.register('stock')} />
                </Field>
              )}
              <Field label="Référence" error={errors.sku?.message}>
                <Input {...form.register('sku')} />
              </Field>
            </Panel>
            <Panel title="Classement" className="grid gap-5">
              {select('categoryId', 'Catégorie', categories, '/admin/categories')}
              {select('brandId', 'Marque', brands, '/admin/marques')}
              <Controller
                control={form.control}
                name="gender"
                render={({ field }) => (
                  <div className="grid gap-1.5">
                    <p className="font-medium text-navy">Collection</p>
                    <SelectFilter label="Collection" className="w-full" value={field.value} options={[['WOMEN', 'Femme'], ['MEN', 'Homme'], ['UNISEX', 'Unisexe']]} onChange={field.onChange} />
                  </div>
                )}
              />
              <Field label="Adresse de la page" optional hint="Laissez vide pour la créer à partir du nom." error={errors.slug?.message}>
                <Input {...form.register('slug')} />
              </Field>
            </Panel>
          </div>
        </div>
      </AdminPage>
    </form>
  );
}

function Toggle({ control, name, label }: { control: ReturnType<typeof useForm<Values, unknown, z.output<typeof schema>>>['control']; name: 'isPublished' | `variants.${number}.isActive`; label: string }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Label className="flex items-center gap-3 text-base font-normal">
          <Switch checked={field.value} onCheckedChange={field.onChange} /> {label}
        </Label>
      )}
    />
  );
}
