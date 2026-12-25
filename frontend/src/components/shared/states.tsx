import { type LucideIcon, RotateCw } from 'lucide-react';
import { DialTicks } from '@/components/shared/dial';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function EmptyState({ icon: Icon, title, children, action, className }: { icon: LucideIcon; title: string; children?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center px-4 py-14 text-center', className)}>
      <div className="relative grid size-28 place-items-center text-slate">
        <DialTicks className="absolute inset-0 text-input" length={7} />
        <Icon className="size-9" strokeWidth={1.5} aria-hidden="true" />
      </div>
      <h2 className="mt-6 text-xl">{title}</h2>
      {children && <p className="mt-2 max-w-md text-muted-foreground">{children}</p>}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry, className }: { message: string; onRetry?: () => void; className?: string }) {
  return (
    <div role="alert" className={cn('flex flex-col items-center gap-4 px-4 py-14 text-center', className)}>
      <p className="max-w-md">{message}</p>
      {onRetry && (
        <Button variant="outline" onClick={onRetry}>
          <RotateCw /> Réessayer
        </Button>
      )}
    </div>
  );
}
