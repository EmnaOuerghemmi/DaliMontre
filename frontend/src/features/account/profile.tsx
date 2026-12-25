'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { applyServerError, Field, SubmitButton } from '@/components/shared/field';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/features/auth/auth-forms';
import { api } from '@/lib/api/client';
import { formatPhone } from '@/lib/format';
import { optionalPhone, password, text } from '@/lib/validation/schemas';
import { useAuth } from '@/stores/auth';
import type { User } from '@/types/api';

const infoSchema = z.object({ firstName: text(80), lastName: text(80), phone: optionalPhone });

export function ProfileForm({ user }: { user: User }) {
  const setUser = useAuth((s) => s.setUser);
  const form = useForm({ resolver: zodResolver(infoSchema), defaultValues: { firstName: user.firstName, lastName: user.lastName, phone: user.phone ? formatPhone(user.phone) : '' } });
  const { errors, isSubmitting, isDirty } = form.formState;
  return (
    <form
      noValidate
      className="grid gap-5 sm:grid-cols-2"
      onSubmit={form.handleSubmit(async (values) => {
        try {
          const { user: saved } = await api<{ user: User }>('/auth/me', { method: 'PATCH', body: values });
          setUser(saved);
          form.reset(values);
          toast.success('Informations enregistrées');
        } catch (error) {
          applyServerError(error, form);
        }
      })}
    >
      <Field label="Prénom" error={errors.firstName?.message}>
        <Input autoComplete="given-name" {...form.register('firstName')} />
      </Field>
      <Field label="Nom" error={errors.lastName?.message}>
        <Input autoComplete="family-name" {...form.register('lastName')} />
      </Field>
      <Field label="Téléphone" optional error={errors.phone?.message}>
        <Input type="tel" autoComplete="tel" {...form.register('phone')} />
      </Field>
      <Field label="Email" hint="Identifiant de connexion, non modifiable.">
        <Input value={user.email} readOnly className="bg-mist" />
      </Field>
      <SubmitButton pending={isSubmitting} disabled={!isDirty} className="justify-self-start">
        Enregistrer
      </SubmitButton>
    </form>
  );
}

const passwordSchema = z
  .object({ currentPassword: z.string().min(1, 'Saisissez votre mot de passe actuel.'), newPassword: password, confirm: z.string() })
  .refine((v) => v.newPassword === v.confirm, { path: ['confirm'], message: 'Les deux mots de passe sont différents.' });

export function PasswordForm() {
  const form = useForm({ resolver: zodResolver(passwordSchema), defaultValues: { currentPassword: '', newPassword: '', confirm: '' } });
  const { errors, isSubmitting } = form.formState;
  return (
    <form
      noValidate
      className="grid max-w-md gap-5"
      onSubmit={form.handleSubmit(async ({ currentPassword, newPassword }) => {
        try {
          await api('/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } });
          form.reset();
          toast.success('Mot de passe modifié', { description: 'Vos autres appareils ont été déconnectés.' });
        } catch (error) {
          applyServerError(error, form);
        }
      })}
    >
      <Field label="Mot de passe actuel" error={errors.currentPassword?.message}>
        <PasswordInput autoComplete="current-password" {...form.register('currentPassword')} />
      </Field>
      <Field label="Nouveau mot de passe" hint="8 caractères au moins, avec une lettre et un chiffre." error={errors.newPassword?.message}>
        <PasswordInput autoComplete="new-password" {...form.register('newPassword')} />
      </Field>
      <Field label="Confirmer le nouveau mot de passe" error={errors.confirm?.message}>
        <PasswordInput autoComplete="new-password" {...form.register('confirm')} />
      </Field>
      <SubmitButton pending={isSubmitting} className="justify-self-start">
        Changer le mot de passe
      </SubmitButton>
    </form>
  );
}
