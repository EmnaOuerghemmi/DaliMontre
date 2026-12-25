'use client';

import { Flag, MessageCircle, MessagesSquare } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { AdminPage, Tag } from '@/components/admin/admin-page';
import { DataTable } from '@/components/admin/data-table';
import { SearchFilter, SelectFilter } from '@/components/admin/filters';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useApi } from '@/hooks/use-api';
import { useQueryState } from '@/hooks/use-query-state';
import { api } from '@/lib/api/client';
import { formatDate, formatRelative, plural } from '@/lib/format';
import type { AdminComment, AdminPost, AdminReport, Person } from '@/types/admin';
import type { Paginated } from '@/types/api';
import { ModerationActions } from './moderation-actions';

const RESET = { q: undefined, hidden: undefined, status: undefined };

export function AdminCommunity() {
  const { get, set } = useQueryState();
  return (
    <AdminPage title="Communauté">
      <Tabs value={get('onglet') || 'signalements'} onValueChange={(onglet) => set({ ...RESET, onglet })}>
        <TabsList className="mb-3 bg-white group-data-[orientation=horizontal]/tabs:h-11 max-sm:w-full max-[359px]:*:px-1 max-[359px]:*:text-[.8rem]">
          <TabsTrigger value="signalements">Signalements</TabsTrigger>
          <TabsTrigger value="publications">Publications</TabsTrigger>
          <TabsTrigger value="commentaires">Commentaires</TabsTrigger>
        </TabsList>
        <TabsContent value="signalements">
          <Reports />
        </TabsContent>
        <TabsContent value="publications">
          <Posts />
        </TabsContent>
        <TabsContent value="commentaires">
          <Comments />
        </TabsContent>
      </Tabs>
    </AdminPage>
  );
}

const Author = ({ person, date }: { person: Person; date: string }) => (
  <>
    <Link href={`/admin/clients/${person.id}`} className="text-navy underline underline-offset-4">
      {person.firstName} {person.lastName}
    </Link>
    <span className="block text-sm text-muted-foreground">{formatDate(date)}</span>
  </>
);
const Visibility = ({ isHidden }: { isHidden: boolean }) => (isHidden ? <Tag tone="bad">Masqué</Tag> : <Tag tone="good">Visible</Tag>);

function ContentFilters() {
  const { get, set } = useQueryState();
  return (
    <>
      <SearchFilter value={get('q')} onChange={(q) => set({ q })} placeholder="Texte ou email de l’auteur" />
      <SelectFilter label="Affichage" allLabel="Visibles et masqués" value={get('hidden')} options={[['false', 'Visibles'], ['true', 'Masqués']]} onChange={(hidden) => set({ hidden })} className="w-52" />
    </>
  );
}

function Posts() {
  const { set, toApi } = useQueryState();
  const result = useApi<Paginated<AdminPost>>(`/admin/community/posts?${toApi(['q', 'hidden', 'page'], { limit: '20' })}`);
  return (
    <DataTable
      result={result}
      unit={['publication']}
      onPage={(page) => set({ page: String(page) })}
      filters={<ContentFilters />}
      empty={{ icon: MessagesSquare, title: 'Aucune publication' }}
      columns={[
        {
          header: 'Publication',
          className: 'min-w-60 whitespace-normal',
          cell: (p) => (
            <>
              <Link href={`/communaute/${p.id}`} target="_blank" className="font-medium text-navy underline underline-offset-4">
                {p.title}
              </Link>
              <p className="line-clamp-2 max-w-prose text-muted-foreground">{p.content}</p>
              <p className="text-sm text-muted-foreground">
                {plural(p._count.likes, 'j’aime', 'j’aime')}, {plural(p._count.comments, 'commentaire')}
                {p._count.reports > 0 && <span className="text-destructive">, {plural(p._count.reports, 'signalement')}</span>}
              </p>
            </>
          ),
        },
        { header: 'Auteur', cell: (p) => <Author person={p.author} date={p.createdAt} /> },
        { header: 'Affichage', cell: (p) => <Visibility isHidden={p.isHidden} /> },
        { header: 'Actions', align: 'right', card: 'full', cell: (p) => <ModerationActions path={`/admin/community/posts/${p.id}`} isHidden={p.isHidden} what="cette publication" onChange={result.reload} /> },
      ]}
    />
  );
}

function Comments() {
  const { set, toApi } = useQueryState();
  const result = useApi<Paginated<AdminComment>>(`/admin/community/comments?${toApi(['q', 'hidden', 'page'], { limit: '20' })}`);
  return (
    <DataTable
      result={result}
      unit={['commentaire']}
      onPage={(page) => set({ page: String(page) })}
      filters={<ContentFilters />}
      empty={{ icon: MessageCircle, title: 'Aucun commentaire' }}
      columns={[
        {
          header: 'Commentaire',
          className: 'min-w-60 whitespace-normal',
          cell: (c) => (
            <>
              <p className="max-w-prose whitespace-pre-line">{c.content}</p>
              <Link href={`/communaute/${c.post.id}`} target="_blank" className="text-sm text-muted-foreground underline underline-offset-4">
                Sur « {c.post.title} »
              </Link>
            </>
          ),
        },
        { header: 'Auteur', cell: (c) => <Author person={c.author} date={c.createdAt} /> },
        { header: 'Affichage', cell: (c) => <Visibility isHidden={c.isHidden} /> },
        { header: 'Actions', align: 'right', card: 'full', cell: (c) => <ModerationActions path={`/admin/community/comments/${c.id}`} isHidden={c.isHidden} what="ce commentaire" onChange={result.reload} /> },
      ]}
    />
  );
}

const REASON: Record<AdminReport['reason'], string> = { SPAM: 'Publicité', OFFENSIVE: 'Propos choquants', OFF_TOPIC: 'Hors sujet', OTHER: 'Autre' };

function Reports() {
  const { get, set, toApi } = useQueryState();
  const status = get('status');
  const result = useApi<Paginated<AdminReport>>(`/admin/community/reports?${toApi(['page'], { limit: '20', ...(status !== 'ALL' && { status: status || 'PENDING' }) })}`);
  const handle = async (report: AdminReport, action: 'HIDE' | 'DISMISS') => {
    await api(`/admin/community/reports/${report.id}/handle`, { method: 'POST', body: { action } });
    toast.success(action === 'HIDE' ? 'Publication masquée' : 'Signalement classé');
    result.reload();
  };
  return (
    <DataTable
      result={result}
      unit={['signalement']}
      onPage={(page) => set({ page: String(page) })}
      filters={<SelectFilter label="Traitement" value={status || 'PENDING'} options={[['PENDING', 'À examiner'], ['RESOLVED', 'Publication masquée'], ['DISMISSED', 'Classés sans suite'], ['ALL', 'Tous']]} onChange={(s) => set({ status: s === 'PENDING' ? undefined : s })} className="w-56" />}
      empty={{ icon: Flag, title: status ? 'Aucun signalement' : 'Rien à examiner', text: 'Les publications signalées par les clients arrivent ici.' }}
      columns={[
        {
          header: 'Publication signalée',
          className: 'min-w-60 whitespace-normal',
          cell: (r) => (
            <>
              <p className="font-medium text-navy">{r.post.title}</p>
              <p className="line-clamp-3 max-w-prose text-muted-foreground">{r.post.content}</p>
              <p className="text-sm text-muted-foreground">
                Par {r.post.author.firstName} {r.post.author.lastName}
              </p>
            </>
          ),
        },
        {
          header: 'Raison',
          className: 'whitespace-normal',
          cell: (r) => (
            <>
              {REASON[r.reason]}
              {r.details && <p className="text-muted-foreground">{r.details}</p>}
            </>
          ),
        },
        {
          header: 'Signalé par',
          cell: (r) => (
            <>
              {r.reporter.firstName} {r.reporter.lastName}
              <span className="block text-sm text-muted-foreground">{formatRelative(r.createdAt)}</span>
            </>
          ),
        },
        {
          header: 'Décision',
          align: 'right',
          card: 'full',
          cell: (r) =>
            r.status === 'PENDING' ? (
              <div className="flex flex-wrap justify-end gap-2">
                <ConfirmDialog
                  trigger={
                    <Button size="sm" variant="ghost">
                      Classer
                    </Button>
                  }
                  title="Classer ce signalement ?"
                  description="La publication reste en ligne."
                  confirmLabel="Classer sans suite"
                  onConfirm={() => handle(r, 'DISMISS')}
                />
                <ConfirmDialog
                  trigger={
                    <Button size="sm" variant="outline">
                      Masquer la publication
                    </Button>
                  }
                  title="Masquer la publication ?"
                  description="Elle disparaît de la communauté et tous ses signalements sont clos."
                  confirmLabel="Masquer la publication"
                  destructive
                  onConfirm={() => handle(r, 'HIDE')}
                />
              </div>
            ) : (
              <>
                <Tag tone={r.status === 'RESOLVED' ? 'bad' : 'neutral'}>{r.status === 'RESOLVED' ? 'Publication masquée' : 'Classé'}</Tag>
                {r.handledBy && <span className="block text-sm text-muted-foreground">Par {r.handledBy.firstName}</span>}
              </>
            ),
        },
      ]}
    />
  );
}
