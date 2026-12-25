import type { Metadata } from 'next';
import { PostDetail } from '@/features/community/post-detail';
import { serverGet } from '@/lib/api/server';
import type { Post } from '@/types/api';

type Props = { params: Promise<{ id: string }> };
const UUID = /^[0-9a-f-]{36}$/i;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const post = UUID.test(id) ? await serverGet<Post>(`/community/posts/${id}`).catch(() => null) : null;
  return post ? { title: post.title, description: post.content.slice(0, 160) } : { title: 'Publication', robots: { index: false } };
}

export default async function Page({ params }: Props) {
  return (
    <div className="container-page pt-10">
      <div className="mx-auto max-w-3xl">
        <PostDetail id={(await params).id} />
      </div>
    </div>
  );
}
