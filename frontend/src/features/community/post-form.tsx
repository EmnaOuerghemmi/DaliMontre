'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { applyServerError, Field, SubmitButton } from '@/components/shared/field';
import { ImageUploader, type PickedImage } from '@/components/shared/image-uploader';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/lib/api/client';
import { text } from '@/lib/validation/schemas';
import type { Post } from '@/types/api';

const schema = z.object({ title: text(120, 3), content: text(5000, 3) });

export function PostDialog({ trigger, post, onSaved }: { trigger: React.ReactNode; post?: Post; onSaved: (post: Post) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-normal text-navy">{post ? 'Modifier la publication' : 'Nouvelle publication'}</DialogTitle>
          <DialogDescription>Visible par tous les visiteurs, avec votre prénom et l’initiale de votre nom.</DialogDescription>
        </DialogHeader>
        <PostForm
          post={post}
          onSaved={(saved) => {
            setOpen(false);
            toast.success(post ? 'Publication modifiée' : 'Publication en ligne');
            onSaved(saved);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function PostForm({ post, onSaved }: { post?: Post; onSaved: (post: Post) => void }) {
  const [images, setImages] = useState<PickedImage[]>(post?.images ?? []);
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { title: post?.title ?? '', content: post?.content ?? '' } });
  const { errors, isSubmitting } = form.formState;
  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={form.handleSubmit(async (values) => {
        const body = { ...values, imagePublicIds: images.map((i) => i.publicId) };
        try {
          onSaved(await api<Post>(post ? `/community/posts/${post.id}` : '/community/posts', { method: post ? 'PUT' : 'POST', body }));
        } catch (error) {
          applyServerError(error, form);
        }
      })}
    >
      <Field label="Titre" error={errors.title?.message}>
        <Input {...form.register('title')} />
      </Field>
      <Field label="Message" error={errors.content?.message}>
        <Textarea rows={6} {...form.register('content')} />
      </Field>
      <div className="grid gap-2">
        <p className="font-medium text-navy">
          Images <span className="font-normal text-muted-foreground">(4 au maximum, 5 Mo chacune)</span>
        </p>
        <ImageUploader value={images} onChange={setImages} max={4} />
      </div>
      <SubmitButton pending={isSubmitting}>{post ? 'Enregistrer' : 'Publier'}</SubmitButton>
    </form>
  );
}
