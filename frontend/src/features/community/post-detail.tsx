'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronLeft, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { applyServerError, Field, SubmitButton } from '@/components/shared/field';
import { Pagination } from '@/components/shared/pagination';
import { ErrorState } from '@/components/shared/states';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useApi } from '@/hooks/use-api';
import { api } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { text } from '@/lib/validation/schemas';
import { useAuth } from '@/stores/auth';
import type { Paginated, Post, PostComment } from '@/types/api';
import { Author, LikeButton, PostActions, PostImages } from './post-parts';

export function PostDetail({ id }: { id: string }) {
  const { ready, user } = useAuth();
  const router = useRouter();
  const [page, setPage] = useState(1);
  const { data: post, error, reload, setData } = useApi<Post>(ready ? `/community/posts/${id}` : null);
  const comments = useApi<Paginated<PostComment>>(ready ? `/community/posts/${id}/comments?page=${page}` : null);

  const back = (
    <Link href="/communaute" className="mb-8 inline-flex items-center gap-1 text-navy hover:underline">
      <ChevronLeft className="size-4" /> Communauté
    </Link>
  );
  if (error) {
    return (
      <>
        {back}
        <ErrorState message={error} onRetry={reload} />
      </>
    );
  }
  if (!post) return <Skeleton className="h-96" />;

  const refresh = () => {
    comments.reload();
    reload();
  };
  return (
    <>
      {back}
      <article>
        <div className="flex items-start justify-between">
          <Author author={post.author} date={post.createdAt} edited={post.updatedAt !== post.createdAt} />
          <PostActions post={post} onEdited={(p) => setData(() => p)} onDeleted={() => router.replace('/communaute')} />
        </div>
        {post.isHidden && <p className="mt-4 bg-mist p-3">Cette publication est masquée par la modération. Vous seul la voyez.</p>}
        <h1 className="mt-6 text-[clamp(2rem,1.6rem+1.6vw,2.9rem)] leading-tight">{post.title}</h1>
        <p className="mt-4 text-lg leading-relaxed whitespace-pre-line">{post.content}</p>
        <PostImages images={post.images} large />
        <div className="mt-4">
          <LikeButton post={post} onChange={(change) => setData((p) => ({ ...p, ...change }))} />
        </div>
      </article>
      <section id="commentaires" className="mt-8 scroll-mt-24 border-t pt-8">
        <h2 className="mb-6 text-2xl">Commentaires</h2>
        {user ? (
          <CommentForm postId={id} onAdded={refresh} />
        ) : (
          <p className="mb-6 text-muted-foreground">
            <Link href={`/connexion?suite=/communaute/${id}`} className="text-navy underline underline-offset-4">
              Connectez-vous
            </Link>{' '}
            pour commenter.
          </p>
        )}
        {comments.error ? (
          <ErrorState message={comments.error} onRetry={comments.reload} />
        ) : !comments.data ? (
          <Skeleton className="h-28" />
        ) : !comments.data.items.length ? (
          <p className="text-muted-foreground">Aucun commentaire pour le moment.</p>
        ) : (
          <ul className={cn('divide-y', comments.loading && 'opacity-50')}>
            {comments.data.items.map((c) => (
              <li key={c.id} className="py-5" data-testid="comment">
                <div className="flex items-start justify-between">
                  <Author author={c.author} date={c.createdAt} />
                  {c.isMine && (
                    <ConfirmDialog
                      trigger={
                        <button type="button" className="grid size-10 place-items-center rounded-full text-muted-foreground hover:bg-mist hover:text-destructive" aria-label="Supprimer mon commentaire">
                          <Trash2 className="size-4" />
                        </button>
                      }
                      title="Supprimer votre commentaire ?"
                      description="Cette action est définitive."
                      confirmLabel="Supprimer"
                      destructive
                      onConfirm={async () => {
                        await api(`/community/comments/${c.id}`, { method: 'DELETE' });
                        toast.success('Commentaire supprimé');
                        refresh();
                      }}
                    />
                  )}
                </div>
                <p className="mt-2 pl-13 leading-relaxed whitespace-pre-line">{c.content}</p>
              </li>
            ))}
          </ul>
        )}
        {comments.data && <Pagination className="mt-6" page={page} totalPages={comments.data.meta.totalPages} onPage={setPage} />}
      </section>
    </>
  );
}

const schema = z.object({ content: text(1000) });

function CommentForm({ postId, onAdded }: { postId: string; onAdded: () => void }) {
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { content: '' } });
  return (
    <form
      noValidate
      className="mb-8 grid gap-3"
      onSubmit={form.handleSubmit(async (body) => {
        try {
          await api(`/community/posts/${postId}/comments`, { method: 'POST', body });
          form.reset();
          onAdded();
        } catch (error) {
          applyServerError(error, form);
        }
      })}
    >
      <Field label="Votre commentaire" error={form.formState.errors.content?.message}>
        <Textarea rows={3} {...form.register('content')} />
      </Field>
      <SubmitButton pending={form.formState.isSubmitting} className="justify-self-start">
        Commenter
      </SubmitButton>
    </form>
  );
}
