'use client';

import { MessageCircle, MessagesSquare, PenLine } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Pagination } from '@/components/shared/pagination';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useApi } from '@/hooks/use-api';
import { plural } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAuth } from '@/stores/auth';
import type { Paginated, Post } from '@/types/api';
import { PostDialog } from './post-form';
import { Author, LikeButton, PostActions, PostImages } from './post-parts';

export function NewPostButton() {
  const user = useAuth((s) => s.user);
  const router = useRouter();
  if (!user) {
    return (
      <Button asChild>
        <Link href="/connexion?suite=/communaute">
          <PenLine /> Me connecter pour publier
        </Link>
      </Button>
    );
  }
  return (
    <PostDialog
      onSaved={(post) => router.push(`/communaute/${post.id}`)}
      trigger={
        <Button>
          <PenLine /> Écrire une publication
        </Button>
      }
    />
  );
}

export function PostList({ authorId }: { authorId?: string }) {
  const [page, setPage] = useState(1);
  const ready = useAuth((s) => s.ready);
  const { data, error, loading, reload, setData } = useApi<Paginated<Post>>(ready ? `/community/posts?page=${page}${authorId ? `&authorId=${authorId}` : ''}` : null);
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) {
    return (
      <div className="grid gap-6" role="status" aria-label="Chargement">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-56" />
        ))}
      </div>
    );
  }
  if (!data.items.length) {
    return (
      <EmptyState icon={MessagesSquare} title="Aucune publication" action={!authorId && <NewPostButton />}>
        {authorId ? 'Ce membre n’a rien publié pour le moment.' : 'Montrez votre montre au poignet, posez une question ou partagez un conseil d’entretien.'}
      </EmptyState>
    );
  }
  const patch = (id: string, change: Partial<Post>) => setData((d) => ({ ...d, items: d.items.map((p) => (p.id === id ? { ...p, ...change } : p)) }));
  return (
    <>
      <ul className={cn('divide-y', loading && 'opacity-50')}>
        {data.items.map((post) => (
          <li key={post.id} className="py-8 first:pt-0" data-testid="post">
            <div className="flex items-start justify-between">
              <Author author={post.author} date={post.createdAt} edited={post.updatedAt !== post.createdAt} />
              <PostActions post={post} onEdited={(p) => patch(p.id, p)} onDeleted={reload} />
            </div>
            <h2 className="mt-4 text-2xl leading-tight">
              <Link href={`/communaute/${post.id}`} className="hover:underline">
                {post.title}
              </Link>
            </h2>
            <p className="mt-2 line-clamp-4 leading-relaxed whitespace-pre-line">{post.content}</p>
            <PostImages images={post.images} />
            <div className="mt-3 flex gap-4">
              <LikeButton post={post} onChange={(change) => patch(post.id, change)} />
              <Link href={`/communaute/${post.id}#commentaires`} className="inline-flex h-11 items-center gap-2 rounded-full px-3 text-navy hover:bg-mist">
                <MessageCircle className="size-5" aria-hidden="true" />
                {post.commentCount ? plural(post.commentCount, 'commentaire') : 'Commenter'}
              </Link>
            </div>
          </li>
        ))}
      </ul>
      <Pagination
        className="mt-8"
        page={page}
        totalPages={data.meta.totalPages}
        onPage={(p) => {
          setPage(p);
          window.scrollTo({ top: 0 });
        }}
      />
    </>
  );
}
