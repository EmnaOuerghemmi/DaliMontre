'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Banknote, ShoppingBag } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { applyServerError, Field, SubmitButton } from '@/components/shared/field';
import { Totals } from '@/components/shared/order-summary';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { FreeShipping } from '@/components/shop/cart-drawer';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useApi } from '@/hooks/use-api';
import { api, ApiError } from '@/lib/api/client';
import { formatPhone, formatPrice } from '@/lib/format';
import { cn, randomUuid } from '@/lib/utils';
import { addressShape, email, optionalText, text } from '@/lib/validation/schemas';
import { useAuth } from '@/stores/auth';
import { useCart } from '@/stores/cart';
import { useLastOrder } from '@/stores/last-order';
import type { Address, Cart, Order, User } from '@/types/api';
import { AddressFields } from './address-fields';

const schema = z.object({
  ...addressShape,
  addressLine: text(200, 5),
  email,
  note: optionalText(500),
  acceptTerms: z.boolean().refine(Boolean, 'Acceptez les conditions de vente pour commander.'),
  saveAddress: z.boolean(),
});
type Input_ = z.input<typeof schema>;

export function Checkout() {
  const { user, ready } = useAuth();
  const { cart, failed, load } = useCart();
  const addresses = useApi<Address[]>(user ? '/me/addresses' : null);
  /** Le panier est vidé par la commande : sans ce témoin, l'écran « panier vide » clignoterait avant la confirmation. */
  const [placed, setPlaced] = useState(false);

  if (!ready || placed || (user && addresses.loading) || (!cart && !failed)) return <CheckoutSkeleton />;
  if (!cart) return <ErrorState message="Le panier n’a pas pu être chargé." onRetry={() => void load()} />;
  if (!cart.items.length) {
    return (
      <EmptyState
        icon={ShoppingBag}
        title="Votre panier est vide"
        action={
          <Button asChild>
            <Link href="/catalogue">Voir le catalogue</Link>
          </Button>
        }
      >
        Ajoutez un article avant de passer commande.
      </EmptyState>
    );
  }
  return <CheckoutForm key={user?.id ?? 'guest'} cart={cart} user={user} addresses={addresses.data ?? []} onPlaced={() => setPlaced(true)} />;
}

const fromAddress = (a: Address) => ({ firstName: a.firstName, lastName: a.lastName, phone: a.phone, addressLine: a.line, governorate: a.governorate as Input_['governorate'], city: a.city, postalCode: a.postalCode ?? '' });

function CheckoutForm({ cart, user, addresses, onPlaced }: { cart: Cart; user: User | null; addresses: Address[]; onPlaced: () => void }) {
  const router = useRouter();
  const loadCart = useCart((s) => s.load);
  const setLastOrder = useLastOrder((s) => s.set);
  /** Même clé pour chaque nouvel essai : l'API ne crée qu'une commande, même si la première réponse s'est perdue. */
  const [idempotencyKey] = useState(randomUuid);
  const initial = addresses.find((a) => a.isDefault) ?? addresses[0];
  const [addressId, setAddressId] = useState(initial?.id ?? null);

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      firstName: user?.firstName ?? '',
      lastName: user?.lastName ?? '',
      phone: user?.phone ?? '',
      addressLine: '',
      governorate: '' as Input_['governorate'],
      city: '',
      postalCode: '',
      ...(initial && fromAddress(initial)),
      email: user?.email ?? '',
      note: '',
      acceptTerms: false,
      saveAddress: !!user && !initial,
    },
  });
  const { errors, isSubmitting } = form.formState;

  const pick = (address: Address | null) => {
    setAddressId(address?.id ?? null);
    const next = address ? fromAddress(address) : { addressLine: '', governorate: '' as Input_['governorate'], city: '', postalCode: '' };
    for (const [key, value] of Object.entries(next)) form.setValue(key as keyof Input_, value);
    form.setValue('saveAddress', !address);
    form.clearErrors();
  };

  const submit = form.handleSubmit(async (values) => {
    try {
      const order = await api<Order>('/orders', {
        method: 'POST',
        body: { ...values, paymentMethod: 'CASH_ON_DELIVERY', idempotencyKey, expectedTotal: cart.total },
      });
      setLastOrder(order);
      onPlaced();
      router.replace(`/commande/confirmation?numero=${order.number}`);
      await loadCart();
    } catch (error) {
      if (error instanceof ApiError && ['STOCK_CHANGED', 'PRICE_CHANGED', 'CART_EMPTY'].includes(error.code)) {
        toast.error(error.message, { duration: 8000 });
        await loadCart();
      } else applyServerError(error, form);
    }
  });

  return (
    <form noValidate onSubmit={submit} className="grid gap-12 lg:grid-cols-[1fr_25rem] lg:gap-16">
      <div className="grid gap-12">
        <section>
          <h2 className="text-2xl">Adresse de livraison</h2>
          {!user && (
            <p className="mt-2 text-muted-foreground">
              Déjà client ?{' '}
              <Link href="/connexion?suite=/commande" className="text-navy underline underline-offset-4">
                Connectez-vous
              </Link>{' '}
              pour retrouver vos adresses. Le compte reste facultatif.
            </p>
          )}
          {addresses.length > 0 && (
            <div role="radiogroup" aria-label="Adresses enregistrées" className="mt-5 grid gap-3 sm:grid-cols-2">
              {addresses.map((a) => (
                <AddressOption key={a.id} selected={addressId === a.id} onSelect={() => pick(a)}>
                  <span className="font-medium text-navy">
                    {a.firstName} {a.lastName}
                  </span>
                  <span>{a.line}</span>
                  <span>
                    {a.city}, {a.governorate}
                  </span>
                  <span className="text-muted-foreground">{formatPhone(a.phone)}</span>
                </AddressOption>
              ))}
              <AddressOption selected={addressId === null} onSelect={() => pick(null)}>
                <span className="font-medium text-navy">Autre adresse</span>
                <span>Saisir une nouvelle adresse</span>
              </AddressOption>
            </div>
          )}
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <AddressFields form={form} lineName="addressLine" />
            <Field label="Email" hint="Pour la confirmation et le suivi de la commande." error={errors.email?.message} className="sm:col-span-2">
              <Input type="email" autoComplete="email" {...form.register('email')} />
            </Field>
            <Field label="Consigne pour le livreur" optional error={errors.note?.message} className="sm:col-span-2">
              <Textarea rows={2} {...form.register('note')} />
            </Field>
            {user && addressId === null && <CheckField form={form} name="saveAddress" label="Enregistrer cette adresse dans mon compte" />}
          </div>
        </section>
        <section>
          <h2 className="text-2xl">Paiement</h2>
          <div className="mt-4 flex gap-4 rounded-md border border-navy p-5 ring-1 ring-navy">
            <Banknote className="mt-0.5 size-6 shrink-0 text-navy" aria-hidden="true" />
            <div>
              <p className="font-medium text-navy">Espèces à la livraison</p>
              <p className="text-muted-foreground">Vous réglez {formatPrice(cart.total)} au livreur, à la réception du colis. Rien à payer maintenant.</p>
            </div>
          </div>
        </section>
      </div>

      <aside className="h-fit bg-mist p-6 lg:sticky lg:top-24" aria-label="Récapitulatif">
        <h2 className="text-2xl">Votre commande</h2>
        <ul className="my-5 divide-y border-y">
          {cart.items.map((i) => (
            <li key={i.id} className="flex gap-3 py-3">
              <span className="relative size-16 shrink-0 overflow-hidden bg-white">{i.imageUrl && <Image src={i.imageUrl} alt="" fill sizes="64px" className="object-cover" />}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-navy">{i.name}</span>
                {i.variantName && <span className="block text-sm text-muted-foreground">{i.variantName}</span>}
                <span className="block text-sm text-muted-foreground">Quantité : {i.quantity}</span>
                {i.issue && <span className="block text-sm text-destructive">{i.issue === 'INSUFFICIENT_STOCK' ? `Il en reste ${i.maxQuantity}` : 'N’est plus disponible'}</span>}
              </span>
              <span className="tabular-nums">{formatPrice(i.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <Totals subtotal={cart.subtotal} shippingFee={cart.shippingFee} total={cart.total} totalLabel="À payer à la livraison" />
        <div className="mt-3">
          <FreeShipping subtotal={cart.subtotal} threshold={cart.freeShippingThreshold} />
        </div>
        <div className="mt-6 grid gap-4">
          <CheckField
            form={form}
            name="acceptTerms"
            label={
              <span>
                J’accepte les{' '}
                <Link href="/pages/conditions-generales" target="_blank" className="underline underline-offset-4">
                  conditions de vente
                </Link>
              </span>
            }
          />
          <SubmitButton size="lg" pending={isSubmitting} disabled={!cart.canCheckout}>
            Confirmer la commande
          </SubmitButton>
          <Button type="button" variant="ghost" onClick={() => useCart.getState().setOpen(true)}>
            Modifier le panier
          </Button>
          {!cart.canCheckout && <p className="text-sm text-destructive">Corrigez les articles signalés dans votre panier.</p>}
        </div>
      </aside>
    </form>
  );
}

const AddressOption = ({ selected, onSelect, children }: { selected: boolean; onSelect: () => void; children: React.ReactNode }) => (
  <button type="button" role="radio" aria-checked={selected} onClick={onSelect} className={cn('grid content-start rounded-md border border-input p-4 text-left hover:border-navy', selected && 'border-navy ring-1 ring-navy')}>
    {children}
  </button>
);

function CheckField({ form, name, label }: { form: ReturnType<typeof useForm<Input_, unknown, z.output<typeof schema>>>; name: 'acceptTerms' | 'saveAddress'; label: React.ReactNode }) {
  const error = form.formState.errors[name]?.message;
  return (
    <Controller
      control={form.control}
      name={name}
      render={({ field }) => (
        <div className="col-span-full">
          <Label className="flex items-start gap-2.5 text-base leading-snug font-normal">
            <Checkbox ref={field.ref} checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} aria-invalid={!!error} className="mt-0.5 bg-white" />
            {label}
          </Label>
          {error && (
            <p role="alert" className="mt-1.5 text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      )}
    />
  );
}

const CheckoutSkeleton = () => (
  <div className="grid gap-12 lg:grid-cols-[1fr_25rem]" role="status" aria-label="Chargement">
    <div className="grid gap-5 sm:grid-cols-2">
      {Array.from({ length: 8 }, (_, i) => (
        <Skeleton key={i} className="h-16" />
      ))}
    </div>
    <Skeleton className="h-96" />
  </div>
);
