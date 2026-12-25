'use client';

import { Eye, EyeOff, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Button } from '@/components/ui/button';
import { api, errorMessage } from '@/lib/api/client';

/** Masquer, réafficher ou supprimer un avis, une publication ou un commentaire. */
export function ModerationActions({ path, isHidden, what, onChange }: { path: string; isHidden: boolean; what: string; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    setBusy(true);
    try {
      await api(path, { method: 'PATCH', body: { isHidden: !isHidden } });
      toast.success(isHidden ? 'À nouveau visible' : 'Masqué dans la boutique');
      onChange();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex justify-end gap-1">
      <Button size="sm" variant="ghost" onClick={toggle} disabled={busy}>
        {isHidden ? <Eye /> : <EyeOff />} {isHidden ? 'Réafficher' : 'Masquer'}
      </Button>
      <ConfirmDialog
        trigger={
          <Button size="icon-sm" variant="ghost" aria-label={`Supprimer ${what}`}>
            <Trash2 />
          </Button>
        }
        title={`Supprimer ${what} ?`}
        description="La suppression est définitive. Masquer suffit pour le retirer de la boutique."
        confirmLabel="Supprimer"
        destructive
        onConfirm={async () => {
          await api(path, { method: 'DELETE' });
          toast.success('Suppression effectuée');
          onChange();
        }}
      />
    </div>
  );
}
