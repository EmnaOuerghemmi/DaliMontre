import { Suspense } from 'react';
import { AuthStage } from '@/features/auth/auth-stage';
import { AuthTabs } from '@/features/auth/auth-tabs';

export function AuthPanel({ title, intro, tabs, className, children }: { title: string; intro?: string; tabs?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <AuthStage className={className}>
      <Suspense>
        {tabs ? <AuthTabs /> : <h1 className="text-3xl leading-tight wrap-anywhere">{title}</h1>}
        {intro && <p className="mt-4 text-muted-foreground">{intro}</p>}
        <div className="mt-6">{children}</div>
      </Suspense>
    </AuthStage>
  );
}
