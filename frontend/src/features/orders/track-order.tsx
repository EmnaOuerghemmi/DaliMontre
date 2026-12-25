'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { applyServerError, Field, SubmitButton } from '@/components/shared/field';
import { StatusBadge } from '@/components/shared/order-status';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api/client';
import { email, text } from '@/lib/validation/schemas';
import type { Order } from '@/types/api';
import { OrderView } from './order-view';

const schema = z.object({ number: text(30, 5), email });

export function TrackOrder() {
  const [order, setOrder] = useState<Order | null>(null);
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { number: '', email: '' } });
  const { errors, isSubmitting } = form.formState;

  if (order) {
    return (
      <>
        <div className="mb-10 flex flex-wrap items-center gap-4">
          <h2 className="text-3xl">Commande {order.number}</h2>
          <StatusBadge status={order.status} />
          <Button variant="outline" size="sm" className="ml-auto" onClick={() => setOrder(null)}>
            Suivre une autre commande
          </Button>
        </div>
        <OrderView order={order} />
      </>
    );
  }
  return (
    <form
      noValidate
      className="grid max-w-md gap-5"
      onSubmit={form.handleSubmit(async (body) => {
        try {
          setOrder(await api<Order>('/orders/track', { method: 'POST', body }));
        } catch (error) {
          applyServerError(error, form);
        }
      })}
    >
      <Field label="Numéro de commande" error={errors.number?.message}>
        <Input autoCapitalize="characters" {...form.register('number')} />
      </Field>
      <Field label="Email utilisé pour la commande" error={errors.email?.message}>
        <Input type="email" autoComplete="email" {...form.register('email')} />
      </Field>
      <SubmitButton pending={isSubmitting}>Afficher la commande</SubmitButton>
    </form>
  );
}
