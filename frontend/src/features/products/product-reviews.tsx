'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { MessageSquareText } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { applyServerError, Field, SubmitButton } from '@/components/shared/field';
import { Pagination } from '@/components/shared/pagination';
import { Rating, RatingInput } from '@/components/shared/rating';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useApi } from '@/hooks/use-api';
import { api } from '@/lib/api/client';
import { formatDate, plural } from '@/lib/format';
import { cn } from '@/lib/utils';
import { text } from '@/lib/validation/schemas';
import { useAuth } from '@/stores/auth';
import type { MyReview, ReviewPage } from '@/types/api';

export function ProductReviews({ slug, average, count }: { slug: string; average: number; count: number }) {
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const userId = useAuth((s) => s.user?.id);
  const list = useApi<ReviewPage>(`/products/${slug}/reviews?sort=${sort}&page=${page}`);
  const mine = useApi<MyReview>(userId ? `/products/${slug}/reviews/mine` : null);
  const router = useRouter();

  const refresh = () => {
    list.reload();
    mine.reload();
    router.refresh();
  };
  const data = list.data;

  return (
    <section id="avis" className="mt-16 scroll-mt-24 lg:mt-24">
      <h2 className="heading-section">Avis</h2>
      <div className="mt-8 grid gap-12 lg:grid-cols-[18rem_1fr]">
        <div>
          {count > 0 && (
            <>
              <p className="font-display text-6xl text-navy tabular-nums">{average.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}</p>
              <Rating value={average} size={20} className="mt-2" />
              <p className="mt-1 text-muted-foreground">{plural(count, 'avis', 'avis')}</p>
              <ul className="mt-5 grid gap-1.5">
                {data?.distribution.map((d) => (
                  <li key={d.rating} className="grid grid-cols-[1rem_1fr_2rem] items-center gap-3 text-sm tabular-nums">
                    <span>{d.rating}</span>
                    <span className="h-1.5 bg-mist">
                      <span className="block h-full bg-navy" style={{ width: `${(d.count / count) * 100}%` }} />
                    </span>
                    <span className="text-right text-muted-foreground">{d.count}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {userId && mine.data && <MyReviewPanel key={mine.data.review?.id ?? 'new'} slug={slug} mine={mine.data} onChange={refresh} />}
          {!userId && <p className="mt-6 text-muted-foreground">Les avis sont réservés aux clients qui ont reçu cet article. Connectez-vous pour déposer le vôtre.</p>}
        </div>

        <div>
          {list.error ? (
            <ErrorState message={list.error} onRetry={list.reload} />
          ) : !data ? (
            <div className="grid gap-6">
              {[1, 2].map((i) => (
                <Skeleton key={i} className="h-28" />
              ))}
            </div>
          ) : !data.items.length ? (
            <EmptyState icon={MessageSquareText} title="Pas encore d’avis" className="py-6">
              Cet article n’a pas encore été évalué par un client livré.
            </EmptyState>
          ) : (
            <>
              <div className="mb-2 flex justify-end">
                <Select
                  value={sort}
                  onValueChange={(v) => {
                    setSort(v);
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="w-44" aria-label="Trier les avis">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="newest">Plus récents</SelectItem>
                    <SelectItem value="best">Meilleures notes</SelectItem>
                    <SelectItem value="worst">Notes les plus basses</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <ul className={cn('divide-y', list.loading && 'opacity-50')}>
                {data.items.map((r) => (
                  <li key={r.id} className="py-6">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <Rating value={r.rating} />
                      <span className="font-medium text-navy">{r.author}</span>
                      <time dateTime={r.createdAt} className="text-sm text-muted-foreground">
                        {formatDate(r.createdAt)}
                      </time>
                    </div>
                    <p className="mt-3 max-w-[65ch] leading-relaxed whitespace-pre-line">{r.comment}</p>
                  </li>
                ))}
              </ul>
              <Pagination className="mt-6" page={data.meta.page} totalPages={data.meta.totalPages} onPage={setPage} />
            </>
          )}
        </div>
      </div>
    </section>
  );
}

const schema = z.object({ rating: z.number().min(1, 'Choisissez une note.'), comment: text(1000, 3) });

function MyReviewPanel({ slug, mine: { review, canReview }, onChange }: { slug: string; mine: MyReview; onChange: () => void }) {
  const [editing, setEditing] = useState(false);
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { rating: review?.rating ?? 0, comment: review?.comment ?? '' } });
  const { errors, isSubmitting } = form.formState;
  const rating = useWatch({ control: form.control, name: 'rating' });

  if (!review && !canReview) return <p className="mt-6 text-muted-foreground">Vous pourrez donner votre avis dès que cet article vous aura été livré.</p>;

  if (review && !editing) {
    return (
      <div className="mt-8 bg-mist p-5">
        <h3 className="text-lg">Votre avis</h3>
        <Rating value={review.rating} className="mt-2" />
        <p className="mt-2 whitespace-pre-line">{review.comment}</p>
        {review.isHidden && <p className="mt-2 text-sm text-destructive">Cet avis a été masqué par la modération.</p>}
        <div className="mt-4 flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            Modifier
          </Button>
          <ConfirmDialog
            trigger={
              <Button size="sm" variant="ghost">
                Supprimer
              </Button>
            }
            title="Supprimer votre avis ?"
            description="Votre note et votre commentaire seront retirés de la fiche produit."
            confirmLabel="Supprimer l’avis"
            destructive
            onConfirm={async () => {
              await api(`/reviews/${review.id}`, { method: 'DELETE' });
              toast.success('Avis supprimé');
              onChange();
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="mt-8 grid gap-4 bg-mist p-5"
      onSubmit={form.handleSubmit(async (body) => {
        try {
          if (review) await api(`/reviews/${review.id}`, { method: 'PUT', body });
          else await api(`/products/${slug}/reviews`, { method: 'POST', body });
          toast.success(review ? 'Avis modifié' : 'Avis publié');
          setEditing(false);
          onChange();
        } catch (error) {
          applyServerError(error, form);
        }
      })}
    >
      <h3 className="text-lg">{review ? 'Modifier votre avis' : 'Donner votre avis'}</h3>
      <div>
        <RatingInput value={rating} onChange={(v) => form.setValue('rating', v, { shouldValidate: true })} />
        {errors.rating && (
          <p role="alert" className="text-sm text-destructive">
            {errors.rating.message}
          </p>
        )}
      </div>
      <Field label="Commentaire" error={errors.comment?.message}>
        <Textarea rows={4} className="bg-white" {...form.register('comment')} />
      </Field>
      <div className="flex gap-2">
        <SubmitButton pending={isSubmitting}>{review ? 'Enregistrer' : 'Publier l’avis'}</SubmitButton>
        {review && (
          <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
            Annuler
          </Button>
        )}
      </div>
    </form>
  );
}
