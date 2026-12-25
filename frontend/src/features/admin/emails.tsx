'use client';

import { Mail } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { AdminPage, Tag } from '@/components/admin/admin-page';
import { DataTable } from '@/components/admin/data-table';
import { SelectFilter } from '@/components/admin/filters';
import { Button } from '@/components/ui/button';
import { useApi } from '@/hooks/use-api';
import { useQueryState } from '@/hooks/use-query-state';
import { api, errorMessage } from '@/lib/api/client';
import { formatDateTime } from '@/lib/format';
import type { EmailLogEntry } from '@/types/admin';
import type { Paginated } from '@/types/api';

const STATUS: Record<EmailLogEntry['status'], { label: string; tone: 'neutral' | 'good' | 'warn' | 'bad' }> = {
  PENDING: { label: 'En attente', tone: 'warn' },
  SENT: { label: 'Envoyé', tone: 'good' },
  FAILED: { label: 'Échec', tone: 'bad' },
  SKIPPED: { label: 'Non envoyé', tone: 'neutral' },
};

export function AdminEmails() {
  const { get, set, toApi } = useQueryState();
  const result = useApi<Paginated<EmailLogEntry> & { transportConfigured: boolean }>(`/admin/emails?${toApi(['status', 'page'], { limit: '20' })}`);
  return (
    <AdminPage title="Emails">
      {result.data?.transportConfigured === false && (
        <p role="status" className="mb-4 rounded-lg border-l-4 border-orange bg-white p-4">
          Aucun email ne part pour le moment : la clé Resend n’est pas configurée sur le serveur (variables <code>RESEND_API_KEY</code> et <code>EMAIL_FROM</code>). Les messages sont enregistrés ici avec l’état « Non envoyé ».
        </p>
      )}
      <DataTable
        result={result}
        unit={['email']}
        onPage={(page) => set({ page: String(page) })}
        filters={<SelectFilter label="État" allLabel="Tous les états" value={get('status')} options={Object.entries(STATUS).map(([v, s]) => [v, s.label] as const)} onChange={(status) => set({ status })} />}
        empty={{ icon: Mail, title: 'Aucun email', text: 'Chaque email de la boutique est tracé ici, avec son résultat.' }}
        columns={[
          {
            header: 'Message',
            className: 'min-w-52 whitespace-normal',
            cell: (e) => (
              <>
                <span className="text-navy">{e.subject}</span>
                <span className="block text-sm break-all text-muted-foreground">{e.recipient}</span>
              </>
            ),
          },
          { header: 'Date', cell: (e) => formatDateTime(e.sentAt ?? e.createdAt) },
          {
            header: 'État',
            card: 'full',
            className: 'whitespace-normal',
            cell: (e) => (
              <>
                <Tag tone={STATUS[e.status].tone}>{STATUS[e.status].label}</Tag>
                {e.lastError && <p className="mt-1 max-w-72 text-sm text-muted-foreground">{e.lastError}</p>}
              </>
            ),
          },
          { header: 'Essais', align: 'right', cell: (e) => e.attempts },
          { header: 'Action', align: 'right', card: 'full', cell: (e) => ['FAILED', 'SKIPPED'].includes(e.status) && <Retry id={e.id} onDone={result.reload} /> },
        ]}
      />
    </AdminPage>
  );
}

function Retry({ id, onDone }: { id: string; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const { status, lastError } = await api<{ status: EmailLogEntry['status']; lastError: string | null }>(`/admin/emails/${id}/retry`, { method: 'POST' });
          if (status === 'SENT') toast.success('Email envoyé');
          else toast.error('L’email n’est pas parti', { description: lastError ?? undefined });
          onDone();
        } catch (error) {
          toast.error(errorMessage(error));
        } finally {
          setBusy(false);
        }
      }}
    >
      Renvoyer
    </Button>
  );
}
