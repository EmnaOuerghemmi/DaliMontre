'use client';

import { Controller, type FieldValues, type Path, type UseFormReturn } from 'react-hook-form';
import { Field } from '@/components/shared/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { GOVERNORATES } from '@/lib/validation/schemas';

interface AddressValues {
  firstName: string;
  lastName: string;
  phone: string;
  governorate: string;
  city: string;
  postalCode: string;
}

/** Champs communs à la commande et au carnet d'adresses. `lineName` : nom du champ de rue dans le formulaire. */
export function AddressFields<T extends FieldValues & AddressValues, Output>({ form, lineName }: { form: UseFormReturn<T, unknown, Output>; lineName: Path<T> }) {
  const errors = form.formState.errors as Record<string, { message?: string } | undefined>;
  const name = (n: keyof AddressValues) => n as Path<T>;
  return (
    <>
      <Field label="Prénom" error={errors.firstName?.message}>
        <Input autoComplete="given-name" {...form.register(name('firstName'))} />
      </Field>
      <Field label="Nom" error={errors.lastName?.message}>
        <Input autoComplete="family-name" {...form.register(name('lastName'))} />
      </Field>
      <Field label="Téléphone" hint="Le livreur vous appelle avant de passer." error={errors.phone?.message} className="sm:col-span-2">
        <Input type="tel" inputMode="tel" autoComplete="tel" placeholder="20 123 456" {...form.register(name('phone'))} />
      </Field>
      <Field label="Adresse" error={errors[lineName]?.message} className="sm:col-span-2">
        <Input autoComplete="street-address" placeholder="Rue, numéro, immeuble, étage" {...form.register(lineName)} />
      </Field>
      <Controller
        control={form.control}
        name={name('governorate')}
        render={({ field }) => (
          <Field label="Gouvernorat" error={errors.governorate?.message} className="sm:col-span-2">
            <GovernorateSelect value={field.value} onChange={field.onChange} onBlur={field.onBlur} />
          </Field>
        )}
      />
      <Field label="Ville ou délégation" error={errors.city?.message}>
        <Input autoComplete="address-level2" {...form.register(name('city'))} />
      </Field>
      <Field label="Code postal" optional error={errors.postalCode?.message}>
        <Input inputMode="numeric" autoComplete="postal-code" maxLength={4} {...form.register(name('postalCode'))} />
      </Field>
    </>
  );
}

function GovernorateSelect({ value, onChange, onBlur, ...aria }: { value: string; onChange: (value: string) => void; onBlur: () => void } & Omit<React.ComponentProps<typeof SelectTrigger>, 'value' | 'onChange' | 'onBlur'>) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-full" onBlur={onBlur} {...aria}>
        <SelectValue placeholder="Choisir" />
      </SelectTrigger>
      <SelectContent>
        {GOVERNORATES.map((g) => (
          <SelectItem key={g} value={g}>
            {g}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
