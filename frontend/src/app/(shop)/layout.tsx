import { SiteShell } from '@/components/shop/site-shell';

export default function Layout({ children }: { children: React.ReactNode }) {
  return <SiteShell>{children}</SiteShell>;
}
