'use client';

import { ImagePlus, Loader2, X } from 'lucide-react';
import Image from 'next/image';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { api, errorMessage } from '@/lib/api/client';
import type { StoredImage } from '@/types/api';
import { cn } from '@/lib/utils';

const MAX_BYTES = 5 * 1024 * 1024;

export interface PickedImage {
  url: string;
  publicId: string | null;
  /** Présent pour une image déjà liée à un produit. */
  id?: string;
  alt?: string | null;
}

export function ImageUploader({ value, onChange, max, label = 'Ajouter une image' }: { value: PickedImage[]; onChange: (images: PickedImage[]) => void; max: number; label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const upload = async (files: File[]) => {
    const added: PickedImage[] = [];
    setBusy(true);
    try {
      for (const file of files.slice(0, max - value.length)) {
        if (file.size > MAX_BYTES) {
          toast.error(`« ${file.name} » dépasse 5 Mo.`);
          continue;
        }
        const body = new FormData();
        body.append('file', file);
        added.push(await api<StoredImage>('/uploads', { method: 'POST', body }));
      }
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      if (added.length) onChange([...value, ...added]);
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const makeFirst = (i: number) => onChange([value[i]!, ...value.filter((_, j) => j !== i)]);

  return (
    <div className="flex flex-wrap gap-3">
      {value.map((image, i) => (
        <div key={image.id ?? image.publicId ?? image.url} className="group relative size-28 overflow-hidden rounded-md bg-mist">
          <Image src={image.url} alt={image.alt ?? ''} fill sizes="112px" className="object-cover" />
          <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="Retirer l’image" className="absolute top-1 right-1 grid size-9 place-items-center rounded-full bg-ink/75 text-white hover:bg-destructive">
            <X className="size-4" />
          </button>
          {max > 1 && i === 0 && <span className="absolute inset-x-0 bottom-0 bg-navy/85 py-0.5 text-center text-xs text-white">Principale</span>}
          {i > 0 && (
            <button type="button" onClick={() => makeFirst(i)} className="absolute inset-x-0 bottom-0 bg-navy/85 py-0.5 text-center text-xs text-white opacity-0 group-hover:opacity-100 focus:opacity-100">
              Mettre en premier
            </button>
          )}
        </div>
      ))}
      {value.length < max && (
        <button type="button" disabled={busy} onClick={() => input.current?.click()} className={cn('grid size-28 place-content-center justify-items-center gap-1.5 rounded-md border border-dashed border-input px-2 text-center text-sm text-muted-foreground hover:border-navy hover:text-navy', busy && 'opacity-60')}>
          {busy ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
          {busy ? 'Envoi…' : label}
        </button>
      )}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple={max > 1} hidden onChange={(e) => void upload([...(e.target.files ?? [])])} data-testid="image-input" />
    </div>
  );
}
