import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PostList } from '@/features/community/post-list';
import { serverGet } from '@/lib/api/server';
import { formatDate, plural } from '@/lib/format';

type Props = { params: Promise<{ id: string }> };
interface Member {
  id: string;
  name: string;
  memberSince: string;
  postCount: number;
  commentCount: number;
}
const getMember = async (params: Props['params']) => {
  const { id } = await params;
  return /^[0-9a-f-]{36}$/i.test(id) ? serverGet<Member>(`/community/authors/${id}`) : null;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await getMember(params))?.name ?? 'Membre', robots: { index: false } };
}

export default async function Page({ params }: Props) {
  const member = await getMember(params);
  if (!member) notFound();
  return (
    <div className="container-page pt-14">
      <div className="mx-auto max-w-3xl">
        <div className="mb-10 flex items-center gap-5 border-b pb-8">
          <span className="grid size-20 shrink-0 place-items-center rounded-full bg-slate font-display text-4xl text-white" aria-hidden="true">
            {member.name.charAt(0)}
          </span>
          <div>
            <h1 className="text-4xl leading-none">{member.name}</h1>
            <p className="mt-2 text-muted-foreground">
              Membre depuis le {formatDate(member.memberSince)}. {plural(member.postCount, 'publication')}, {plural(member.commentCount, 'commentaire')}.
            </p>
          </div>
        </div>
        <PostList authorId={member.id} />
      </div>
    </div>
  );
}
