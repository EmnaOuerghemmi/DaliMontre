import type { Metadata, Viewport } from 'next';
import { Hanken_Grotesk, Jost } from 'next/font/google';
import { Toaster } from 'sonner';
import { AppProviders } from '@/components/shared/app-providers';
import { getSettings } from '@/lib/api/server';
import './globals.css';

const jost = Jost({ subsets: ['latin'], variable: '--font-jost', display: 'swap' });
const hanken = Hanken_Grotesk({ subsets: ['latin', 'latin-ext'], variable: '--font-hanken', display: 'swap' });

export async function generateMetadata(): Promise<Metadata> {
  const { storeName, heroText } = await getSettings();
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
    title: { default: `${storeName}, montres et accessoires en Tunisie`, template: `%s | ${storeName}` },
    description: heroText || 'Montres et accessoires pour femme et homme, livrés en Tunisie et payés à la réception.',
    openGraph: { siteName: storeName, locale: 'fr_TN', type: 'website' },
  };
}

export const viewport: Viewport = { themeColor: '#101c35' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${jost.variable} ${hanken.variable}`} data-scroll-behavior="smooth">
      <body>
        <AppProviders>{children}</AppProviders>
        <Toaster
          position="bottom-left"
          toastOptions={{
            classNames: {
              toast: '!rounded-md !border-0 !bg-navy !text-white !shadow-lg !font-sans',
              description: '!text-white/75',
              error: '!bg-destructive',
              closeButton: '!bg-navy !text-white',
            },
          }}
        />
      </body>
    </html>
  );
}
