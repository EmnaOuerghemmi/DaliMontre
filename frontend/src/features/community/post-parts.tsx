'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Flag, Heart, MoreHorizontal } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { useLoginGate } from '@/components/shared/require-auth';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { applyServerError, Field, SubmitButton } from '@/components/shared/field';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import { api, errorMessage } from '@/lib/api/client';
import { formatRelative, plural } from '@/lib/format';
import { cn } from '@/lib/utils';
import { optionalText } from '@/lib/validation/schemas';
import type { Post, StoredImage } from '@/types/api';
import { PostDialog } from './post-form';

export function Author({ author, date, edited }: { author: Post['author']; date: string; edited?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-slate font-medium text-white" aria-hidden="true">
        {author.name.charAt(0)}
      </span>
      <p className="leading-tight">
        <Link href={`/communaute/membres/${author.id}`} className="font-medium text-navy hover:underline">
          {author.name}
        </Link>
        <span className="block text-sm text-muted-foreground">
          <time dateTime={date} suppressHydrationWarning>
            {formatRelative(date)}
          </time>
          {edited && ', modifié'}
        </span>
      </p>
    </div>
  );
}

export function PostImages({ images, large }: { images: StoredImage[]; large?: boolean }) {
  if (!images.length) return null;
  return (
    <div className={cn('mt-5 grid gap-2', images.length > 1 && 'grid-cols-2')}>
      {images.map((image) => (
        <a key={image.publicId} href={image.url} target="_blank" rel="noopener noreferrer" className={cn('relative block overflow-hidden bg-mist', images.length === 1 ? 'aspect-video' : 'aspect-square')}>
          <Image src={image.url} alt="Photo jointe à la publication" fill sizes={large ? '(min-width: 1024px) 45rem, 100vw' : '(min-width: 1024px) 22rem, 50vw'} className="object-cover" />
        </a>
      ))}
    </div>
  );
}

export function LikeButton({ post, onChange }: { post: Post; onChange: (patch: Partial<Post>) => void }) {
  const gate = useLoginGate();
  const [busy, setBusy] = useState(false);
  const click = async () => {
    setBusy(true);
    try {
      if (!(await gate('Connectez-vous pour aimer une publication.'))) return;
      await api(`/community/posts/${post.id}/like`, { method: post.likedByMe ? 'DELETE' : 'PUT' });
      onChange({ likedByMe: !post.likedByMe, likeCount: post.likeCount + (post.likedByMe ? -1 : 1) });
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <button type="button" onClick={click} disabled={busy} aria-pressed={post.likedByMe} className="-ml-3 inline-flex h-11 items-center gap-2 rounded-full px-3 text-navy hover:bg-mist">
      <Heart className={cn('size-5', post.likedByMe && 'fill-orange text-orange')} aria-hidden="true" />
      {post.likeCount ? plural(post.likeCount, 'j’aime', 'j’aime') : 'J’aime'}
    </button>
  );
}

export function PostActions({ post, onEdited, onDeleted }: { post: Post; onEdited: (post: Post) => void; onDeleted: () => void }) {
  if (!post.isMine) return <ReportDialog postId={post.id} />;
  return (
    <Popover>
      <PopoverTrigger className="grid size-11 place-items-center rounded-full text-navy hover:bg-mist" aria-label="Actions sur la publication">
        <MoreHorizontal className="size-5" />
      </PopoverTrigger>
      <PopoverContent align="end" className="grid w-44 p-1">
        <PostDialog
          post={post}
          onSaved={onEdited}
          trigger={
            <Button variant="ghost" className="justify-start">
              Modifier
            </Button>
          }
        />
        <ConfirmDialog
          trigger={
            <Button variant="ghost" className="justify-start text-destructive hover:text-destructive">
              Supprimer
            </Button>
          }
          title="Supprimer la publication ?"
          description="Ses commentaires et ses j’aime seront supprimés aussi. Cette action est définitive."
          confirmLabel="Supprimer la publication"
          destructive
          onConfirm={async () => {
            await api(`/community/posts/${post.id}`, { method: 'DELETE' });
            toast.success('Publication supprimée');
            onDeleted();
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

const REASONS = [
  ['SPAM', 'Publicité ou contenu indésirable'],
  ['OFFENSIVE', 'Propos injurieux ou choquants'],
  ['OFF_TOPIC', 'Sans rapport avec la boutique'],
  ['OTHER', 'Autre raison'],
] as const;
const reportSchema = z.object({ reason: z.enum(['SPAM', 'OFFENSIVE', 'OFF_TOPIC', 'OTHER'], { error: 'Choisissez une raison.' }), details: optionalText(500) });

function ReportDialog({ postId }: { postId: string }) {
  const gate = useLoginGate();
  const [open, setOpen] = useState(false);
  const form = useForm({ resolver: zodResolver(reportSchema), defaultValues: { details: '' } });
  const { errors, isSubmitting } = form.formState;
  return (
    <Dialog open={open} onOpenChange={async (next) => setOpen(next && (await gate('Connectez-vous pour signaler une publication.')))}>
      <DialogTrigger className="grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-mist hover:text-navy" aria-label="Signaler la publication">
        <Flag className="size-4.5" />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-normal text-navy">Signaler la publication</DialogTitle>
          <DialogDescription>Un modérateur l’examinera. L’auteur ne saura pas qui l’a signalée.</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="grid gap-5"
          onSubmit={form.handleSubmit(async (body) => {
            try {
              await api(`/community/posts/${postId}/report`, { method: 'POST', body });
              setOpen(false);
              form.reset();
              toast.success('Signalement transmis');
            } catch (error) {
              applyServerError(error, form);
            }
          })}
        >
          <fieldset className="grid gap-2.5">
            <legend className="mb-2 font-medium text-navy">Raison</legend>
            {REASONS.map(([value, label]) => (
              <label key={value} className="flex items-center gap-2.5">
                <input type="radio" value={value} className="size-4 accent-navy" {...form.register('reason')} />
                {label}
              </label>
            ))}
            {errors.reason && (
              <p role="alert" className="text-sm text-destructive">
                {errors.reason.message}
              </p>
            )}
          </fieldset>
          <Field label="Précisions" optional error={errors.details?.message}>
            <Textarea rows={3} {...form.register('details')} />
          </Field>
          <SubmitButton pending={isSubmitting}>Envoyer le signalement</SubmitButton>
        </form>
      </DialogContent>
    </Dialog>
  );
}
