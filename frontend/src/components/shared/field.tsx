'use client';

import { Loader2 } from 'lucide-react';
import { cloneElement, isValidElement, type ReactElement, useId } from 'react';
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ApiError, errorMessage } from '@/lib/api/client';
import { cn } from '@/lib/utils';

/** Relie libellé, aide, erreur et champ pour les lecteurs d'écran. */
export function Field({ label, error, hint, optional, className, children }: { label: string; error?: string; hint?: string; optional?: boolean; className?: string; children: ReactElement }) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={cn('grid content-start gap-1.5', className)}>
      <Label htmlFor={id} className="text-[.95rem] text-navy">
        {label}
        {optional && <span className="font-normal text-muted-foreground">(facultatif)</span>}
      </Label>
      {isValidElement(children) && cloneElement(children as ReactElement<Record<string, unknown>>, { id, 'aria-invalid': !!error || undefined, 'aria-describedby': describedBy })}
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function SubmitButton({ pending, children, ...props }: React.ComponentProps<typeof Button> & { pending: boolean }) {
  return (
    <Button type="submit" disabled={pending || props.disabled} {...props}>
      {pending && <Loader2 className="animate-spin" />}
      {children}
    </Button>
  );
}

/** Replace les erreurs de validation de l'API sous leur champ, et affiche le reste en notification. */
export function applyServerError<T extends FieldValues, Output>(error: unknown, form: UseFormReturn<T, unknown, Output>) {
  const fields = error instanceof ApiError ? error.fieldErrors : [];
  const known = fields.filter((f) => f.field.split('.')[0]! in form.getValues());
  for (const { field, message } of known) form.setError(field as Path<T>, { message });
  if (!known.length) toast.error(errorMessage(error));
  else toast.error('Vérifiez les champs signalés.');
}
