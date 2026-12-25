'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { AdminPage, Tag } from '@/components/admin/admin-page';
import { DataTable } from '@/components/admin/data-table';
import { SelectFilter } from '@/components/admin/filters';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { applyServerError, Field, SubmitButton } from '@/components/shared/field';
import { ImageUploader, type PickedImage } from '@/components/shared/image-uploader';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useApi } from '@/hooks/use-api';
import { api } from '@/lib/api/client';
import { plural } from '@/lib/format';
import { optionalText, text } from '@/lib/validation/schemas';
import type { AdminTaxonomy } from '@/types/admin';

const COPY = {
  categories: { title: 'Catégories', one: 'catégorie', the: 'la catégorie', filter: 'categoryId' },
  brands: { title: 'Marques', one: 'marque', the: 'la marque', filter: 'brandId' },
} as const;
type Resource = keyof typeof COPY;

/** Catégories et marques ont la même structure : un seul écran pour les deux. */
export function AdminTaxonomies({ resource }: { resource: Resource }) {
  const copy = COPY[resource];
  const { data, ...state } = useApi<AdminTaxonomy[]>(`/admin/${resource}`);
  const [editing, setEditing] = useState<AdminTaxonomy | 'new' | null>(null);
  const create = (
    <Button onClick={() => setEditing('new')}>
      <Plus /> Nouvelle {copy.one}
    </Button>
  );
  return (
    <AdminPage title={copy.title} actions={create}>
      <DataTable
        result={{ ...state, data: data && { items: data, meta: { page: 1, limit: data.length, total: data.length, totalPages: 1 } } }}
        onPage={() => undefined}
        unit={[copy.one]}
        empty={{ icon: Tags, title: `Aucune ${copy.one}`, text: `Chaque produit appartient à une ${copy.one}.`, action: create }}
        columns={[
          {
            header: 'Nom',
            cell: (t) => (
              <div className="flex items-center gap-3">
                <span className="relative size-11 shrink-0 overflow-hidden rounded-full bg-mist">{t.imageUrl && <Image src={t.imageUrl} alt="" fill sizes="44px" className="object-cover" />}</span>
                <span className="font-medium text-navy">{t.name}</span>
              </div>
            ),
          },
          { header: 'Description', className: 'max-w-80 whitespace-normal text-muted-foreground', cell: (t) => t.description },
          { header: 'Ordre', cell: (t) => t.position },
          { header: 'Affichage', cell: (t) => (t.isActive ? <Tag tone="good">Visible</Tag> : <Tag>Masquée</Tag>) },
          {
            header: 'Produits',
            align: 'right',
            cell: (t) => (
              <Link href={`/admin/produits?${copy.filter}=${t.id}`} className="tabular-nums underline underline-offset-4">
                {t.productCount}
              </Link>
            ),
          },
          {
            header: 'Actions',
            align: 'right',
            card: 'corner',
            cell: (t) => (
              <div className="flex justify-end">
                <Button size="icon-sm" variant="ghost" aria-label={`Modifier ${t.name}`} onClick={() => setEditing(t)}>
                  <Pencil />
                </Button>
                <DeleteTaxonomy resource={resource} item={t} others={(data ?? []).filter((x) => x.id !== t.id)} onDeleted={state.reload} />
              </div>
            ),
          },
        ]}
      />
      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-normal text-navy">{editing === 'new' ? `Nouvelle ${copy.one}` : `Modifier ${copy.the}`}</DialogTitle>
            <DialogDescription className="sr-only">{copy.title}</DialogDescription>
          </DialogHeader>
          {editing && (
            <TaxonomyForm
              resource={resource}
              item={editing === 'new' ? undefined : editing}
              onSaved={() => {
                setEditing(null);
                toast.success(editing === 'new' ? 'Création enregistrée' : 'Modification enregistrée');
                state.reload();
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </AdminPage>
  );
}

const schema = z.object({ name: text(80), slug: optionalText(80), description: optionalText(500), position: z.string().trim().regex(/^\d{1,4}$/, 'Nombre entre 0 et 9999.'), isActive: z.boolean() });

function TaxonomyForm({ resource, item, onSaved }: { resource: Resource; item?: AdminTaxonomy; onSaved: () => void }) {
  const [image, setImage] = useState<PickedImage[]>(item?.imageUrl ? [{ url: item.imageUrl, publicId: item.imagePublicId }] : []);
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: item?.name ?? '', slug: item?.slug ?? '', description: item?.description ?? '', position: String(item?.position ?? 0), isActive: item?.isActive ?? true },
  });
  const { errors, isSubmitting } = form.formState;
  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={form.handleSubmit(async (values) => {
        try {
          await api(item ? `/admin/${resource}/${item.id}` : `/admin/${resource}`, { method: item ? 'PUT' : 'POST', body: { ...values, imagePublicId: image[0]?.publicId ?? null } });
          onSaved();
        } catch (error) {
          applyServerError(error, form);
        }
      })}
    >
      <Field label="Nom" error={errors.name?.message}>
        <Input {...form.register('name')} />
      </Field>
      <Field label="Description" optional error={errors.description?.message}>
        <Textarea rows={2} {...form.register('description')} />
      </Field>
      <div className="grid gap-2">
        <p className="font-medium text-navy">Image</p>
        <ImageUploader max={1} value={image} onChange={setImage} />
        <p className="text-sm text-muted-foreground">Sans image, la boutique affiche la photo d’un de ses produits.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Adresse de la page" optional error={errors.slug?.message}>
          <Input {...form.register('slug')} />
        </Field>
        <Field label="Ordre d’affichage" error={errors.position?.message}>
          <Input inputMode="numeric" {...form.register('position')} />
        </Field>
      </div>
      <Controller
        control={form.control}
        name="isActive"
        render={({ field }) => (
          <Label className="flex items-center gap-3 text-base font-normal">
            <Switch checked={field.value} onCheckedChange={field.onChange} /> Visible dans la boutique, avec ses produits
          </Label>
        )}
      />
      <SubmitButton pending={isSubmitting}>Enregistrer</SubmitButton>
    </form>
  );
}

function DeleteTaxonomy({ resource, item, others, onDeleted }: { resource: Resource; item: AdminTaxonomy; others: AdminTaxonomy[]; onDeleted: () => void }) {
  const [target, setTarget] = useState('');
  const used = item.productCount > 0;
  return (
    <ConfirmDialog
      trigger={
        <Button size="icon-sm" variant="ghost" aria-label={`Supprimer ${item.name}`}>
          <Trash2 />
        </Button>
      }
      title={`Supprimer « ${item.name} » ?`}
      description={used ? `${plural(item.productCount, 'produit')} l’${item.productCount > 1 ? 'utilisent' : 'utilise'} encore. Choisissez où ${item.productCount > 1 ? 'les' : 'le'} déplacer.` : 'Aucun produit ne l’utilise. La suppression est définitive.'}
      confirmLabel={used ? 'Déplacer puis supprimer' : 'Supprimer'}
      destructive
      disabled={used && !target}
      onConfirm={async () => {
        await api(`/admin/${resource}/${item.id}`, { method: 'DELETE', query: { reassignTo: target } });
        toast.success('Suppression effectuée');
        onDeleted();
      }}
    >
      {used && <SelectFilter label="Déplacer les produits vers" allLabel="Choisir une destination" className="w-full" value={target} options={others.map((o) => [o.id, o.name] as const)} onChange={setTarget} />}
    </ConfirmDialog>
  );
}
