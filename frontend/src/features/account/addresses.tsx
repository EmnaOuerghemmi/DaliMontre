'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { MapPin, Plus } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { applyServerError, SubmitButton } from '@/components/shared/field';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { AddressFields } from '@/features/checkout/address-fields';
import { useApi } from '@/hooks/use-api';
import { api } from '@/lib/api/client';
import { formatPhone } from '@/lib/format';
import { addressShape, text } from '@/lib/validation/schemas';
import { useAuth } from '@/stores/auth';
import type { Address, User } from '@/types/api';
import { AccountTitle } from './account-title';

export function Addresses() {
  const user = useAuth((s) => s.user);
  const { data, error, reload } = useApi<Address[]>('/me/addresses');
  const [editing, setEditing] = useState<Address | 'new' | null>(null);
  const add = (
    <Button onClick={() => setEditing('new')}>
      <Plus /> Ajouter une adresse
    </Button>
  );
  return (
    <>
      <AccountTitle title="Mes adresses">{!!data?.length && add}</AccountTitle>
      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      ) : !data.length ? (
        <EmptyState icon={MapPin} title="Aucune adresse enregistrée" action={add} className="py-6">
          Une adresse enregistrée remplit votre prochaine commande à votre place.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {data.map((a) => (
            <li key={a.id} className="flex flex-col rounded-md border p-5">
              {a.isDefault && <p className="mb-2 self-start bg-mist px-2 py-0.5 text-sm text-navy">Adresse par défaut</p>}
              <p className="font-medium text-navy">
                {a.firstName} {a.lastName}
              </p>
              <p>{a.line}</p>
              <p>
                {a.postalCode} {a.city}, {a.governorate}
              </p>
              <p className="text-muted-foreground">{formatPhone(a.phone)}</p>
              <div className="mt-auto flex gap-2 pt-4">
                <Button size="sm" variant="outline" onClick={() => setEditing(a)}>
                  Modifier
                </Button>
                <ConfirmDialog
                  trigger={
                    <Button size="sm" variant="ghost">
                      Supprimer
                    </Button>
                  }
                  title="Supprimer cette adresse ?"
                  description={`${a.line}, ${a.city}. Vos commandes passées ne changent pas.`}
                  confirmLabel="Supprimer l’adresse"
                  destructive
                  onConfirm={async () => {
                    await api(`/me/addresses/${a.id}`, { method: 'DELETE' });
                    toast.success('Adresse supprimée');
                    reload();
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-normal text-navy">{editing === 'new' ? 'Nouvelle adresse' : 'Modifier l’adresse'}</DialogTitle>
            <DialogDescription>Livraison en Tunisie uniquement.</DialogDescription>
          </DialogHeader>
          {editing && (
            <AddressForm
              address={editing === 'new' ? null : editing}
              user={user}
              onSaved={() => {
                setEditing(null);
                toast.success('Adresse enregistrée');
                reload();
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

const schema = z.object({ ...addressShape, line: text(200, 5), isDefault: z.boolean() });

function AddressForm({ address, user, onSaved }: { address: Address | null; user: User | null; onSaved: () => void }) {
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      firstName: address?.firstName ?? user?.firstName ?? '',
      lastName: address?.lastName ?? user?.lastName ?? '',
      phone: address?.phone ?? user?.phone ?? '',
      line: address?.line ?? '',
      governorate: (address?.governorate ?? '') as z.input<typeof schema>['governorate'],
      city: address?.city ?? '',
      postalCode: address?.postalCode ?? '',
      isDefault: address?.isDefault ?? false,
    },
  });
  return (
    <form
      noValidate
      className="grid gap-5 sm:grid-cols-2"
      onSubmit={form.handleSubmit(async (body) => {
        try {
          await api(address ? `/me/addresses/${address.id}` : '/me/addresses', { method: address ? 'PUT' : 'POST', body });
          onSaved();
        } catch (error) {
          applyServerError(error, form);
        }
      })}
    >
      <AddressFields form={form} lineName="line" />
      {!address?.isDefault && (
        <Controller
          control={form.control}
          name="isDefault"
          render={({ field }) => (
            <Label className="flex items-center gap-2.5 text-base font-normal sm:col-span-2">
              <Checkbox checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} /> Utiliser cette adresse par défaut
            </Label>
          )}
        />
      )}
      <SubmitButton pending={form.formState.isSubmitting} className="sm:col-span-2">
        Enregistrer l’adresse
      </SubmitButton>
    </form>
  );
}
