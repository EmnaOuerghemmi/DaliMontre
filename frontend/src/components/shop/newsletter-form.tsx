'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { applyServerError, SubmitButton } from '@/components/shared/field';
import { api } from '@/lib/api/client';
import { email } from '@/lib/validation/schemas';

const schema = z.object({ email });

export function NewsletterForm() {
  const [done, setDone] = useState(false);
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { email: '' } });
  const { errors, isSubmitting } = form.formState;
  if (done) return <p role="status" className="text-lg">Votre adresse est enregistrée.</p>;
  return (
    <form
      noValidate
      className="w-full max-w-lg"
      onSubmit={form.handleSubmit(async (values) => {
        try {
          await api('/newsletter', { method: 'POST', body: values });
          setDone(true);
        } catch (error) {
          applyServerError(error, form);
        }
      })}
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        <input {...form.register('email')} type="email" autoComplete="email" aria-label="Votre adresse email" aria-invalid={!!errors.email} aria-describedby="newsletter-error" placeholder="vous@exemple.tn" className="h-13 rounded-md sm:flex-1 border border-input bg-white px-4 text-ink placeholder:text-muted-foreground" />
        <SubmitButton pending={isSubmitting} size="lg">
          M’inscrire
        </SubmitButton>
      </div>
      <p id="newsletter-error" role="alert" className="mt-2 text-sm text-destructive empty:hidden">{errors.email?.message}</p>
    </form>
  );
}
