'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { applyServerError, Field, SubmitButton } from '@/components/shared/field';
import { safeNext } from '@/components/shared/require-auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useWinding } from '@/features/auth/auth-stage';
import { api } from '@/lib/api/client';
import { email, optionalPhone, password, text } from '@/lib/validation/schemas';
import { useAuth } from '@/stores/auth';

export function PasswordInput(props: React.ComponentProps<typeof Input>) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={visible ? 'text' : 'password'} className="pr-12" />
      <button type="button" onClick={() => setVisible((v) => !v)} aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted-foreground hover:text-navy">
        {visible ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
      </button>
    </div>
  );
}

/** Renvoie un visiteur déjà connecté vers la page demandée. */
function useNext(fallback?: string) {
  const next = safeNext(useSearchParams().get('suite'), fallback);
  const { user, ready } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (ready && user) router.replace(next);
  }, [ready, user, next, router]);
}

const currentPassword = z.string().min(1, 'Saisissez votre mot de passe.');
const loginSchema = z.object({ email, password: currentPassword });

/** Partagé avec l'entrée du back-office, qui refuse les comptes clients. */
export function LoginFields({ footer }: { footer?: React.ReactNode }) {
  const login = useAuth((s) => s.login);
  const form = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });
  const { errors, isSubmitting } = form.formState;
  useWinding(form.control, { email, password: currentPassword });
  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={form.handleSubmit(async (v) => {
        try {
          await login(v.email, v.password);
        } catch (error) {
          form.resetField('password');
          applyServerError(error, form);
        }
      })}
    >
      <Field label="Email" error={errors.email?.message}>
        <Input type="email" autoComplete="email" {...form.register('email')} />
      </Field>
      <Field label="Mot de passe" error={errors.password?.message}>
        <PasswordInput autoComplete="current-password" {...form.register('password')} />
      </Field>
      {footer}
      <SubmitButton size="lg" pending={isSubmitting}>
        Me connecter
      </SubmitButton>
    </form>
  );
}

export function LoginForm() {
  useNext();
  return (
    <>
      <LoginFields
        footer={
          <Link href="/mot-de-passe-oublie" className="justify-self-start text-navy underline underline-offset-4">
            Mot de passe oublié
          </Link>
        }
      />
    </>
  );
}

const registerSchema = z.object({ firstName: text(80), lastName: text(80), email, phone: optionalPhone, password });

export function RegisterForm() {
  useNext();
  const register = useAuth((s) => s.register);
  const form = useForm({ resolver: zodResolver(registerSchema), defaultValues: { firstName: '', lastName: '', email: '', phone: '', password: '' } });
  const { errors, isSubmitting } = form.formState;
  useWinding(form.control, { firstName: text(80), lastName: text(80), email, password });
  return (
    <>
      <form
        noValidate
        className="grid gap-x-5 gap-y-4 sm:grid-cols-2"
        onSubmit={form.handleSubmit(async (values) => {
          try {
            await register(values);
            toast.success('Votre compte est créé');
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
        <Field label="Email" error={errors.email?.message} className="sm:col-span-2">
          <Input type="email" autoComplete="email" {...form.register('email')} />
        </Field>
        <Field label="Téléphone" optional error={errors.phone?.message} className="sm:col-span-2">
          <Input type="tel" autoComplete="tel" placeholder="20 123 456" {...form.register('phone')} />
        </Field>
        <Field label="Mot de passe" hint="8 caractères au moins, avec une lettre et un chiffre." error={errors.password?.message} className="sm:col-span-2">
          <PasswordInput autoComplete="new-password" {...form.register('password')} />
        </Field>
        <p className="text-sm text-muted-foreground sm:col-span-2">
          Vos données servent à traiter vos commandes. Détails dans la page{' '}
          <Link href="/pages/confidentialite" className="underline underline-offset-4">
            Confidentialité
          </Link>
          .
        </p>
        <SubmitButton size="lg" pending={isSubmitting} className="sm:col-span-2">
          Créer mon compte
        </SubmitButton>
      </form>
    </>
  );
}

const forgotSchema = z.object({ email });

export function ForgotForm() {
  const [sent, setSent] = useState(false);
  const form = useForm({ resolver: zodResolver(forgotSchema), defaultValues: { email: '' } });
  const { errors, isSubmitting } = form.formState;
  useWinding(form.control, { email });
  if (sent) {
    return (
      <p role="status" className="text-lg leading-relaxed">
        Si un compte utilise cette adresse, un lien de réinitialisation valable une heure va lui être envoyé. Pensez à regarder dans les courriers indésirables.
      </p>
    );
  }
  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={form.handleSubmit(async (body) => {
        try {
          await api('/auth/forgot-password', { method: 'POST', body });
          setSent(true);
        } catch (error) {
          applyServerError(error, form);
        }
      })}
    >
      <Field label="Email du compte" error={errors.email?.message}>
        <Input type="email" autoComplete="email" {...form.register('email')} />
      </Field>
      <SubmitButton size="lg" pending={isSubmitting}>
        Recevoir le lien
      </SubmitButton>
    </form>
  );
}

const resetSchema = z.object({ password, confirm: z.string() }).refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Les deux mots de passe sont différents.' });

export function ResetForm() {
  const token = useSearchParams().get('token');
  const router = useRouter();
  const form = useForm({ resolver: zodResolver(resetSchema), defaultValues: { password: '', confirm: '' } });
  const { errors, isSubmitting } = form.formState;
  useWinding(form.control, { password, confirm: password });
  if (!token) {
    return (
      <>
        <p className="mb-5 text-lg">Ce lien est incomplet. Demandez-en un nouveau.</p>
        <Button asChild>
          <Link href="/mot-de-passe-oublie">Demander un lien</Link>
        </Button>
      </>
    );
  }
  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={form.handleSubmit(async (v) => {
        try {
          await api('/auth/reset-password', { method: 'POST', body: { token, password: v.password } });
          toast.success('Mot de passe modifié. Vous pouvez vous connecter.');
          router.replace('/connexion');
        } catch (error) {
          applyServerError(error, form);
        }
      })}
    >
      <Field label="Nouveau mot de passe" hint="8 caractères au moins, avec une lettre et un chiffre." error={errors.password?.message}>
        <PasswordInput autoComplete="new-password" {...form.register('password')} />
      </Field>
      <Field label="Confirmer le mot de passe" error={errors.confirm?.message}>
        <PasswordInput autoComplete="new-password" {...form.register('confirm')} />
      </Field>
      <SubmitButton size="lg" pending={isSubmitting}>
        Changer le mot de passe
      </SubmitButton>
    </form>
  );
}
