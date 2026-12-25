import type { Metadata } from 'next';
import { NewPostButton, PostList } from '@/features/community/post-list';

export const metadata: Metadata = { title: 'Communauté', description: 'Photos au poignet, questions et conseils entre clients.', alternates: { canonical: '/communaute' } };

export default function Page() {
  return (
    <div className="container-page pt-14">
      <div className="mx-auto max-w-3xl">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-6 border-b pb-8">
          <div>
            <h1 className="text-[clamp(2.25rem,1.6rem+2.4vw,3.5rem)] leading-none">Communauté</h1>
            <p className="mt-3 text-lg text-muted-foreground">Photos au poignet, questions et conseils entre clients.</p>
          </div>
          <NewPostButton />
        </div>
        <PostList />
      </div>
    </div>
  );
}
