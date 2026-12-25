import { Mail, MapPin, Phone } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { getSettings } from '@/lib/api/server';
import { formatPhone } from '@/lib/format';

export const metadata: Metadata = { title: 'Contact', alternates: { canonical: '/contact' } };

export default async function ContactPage() {
  const s = await getSettings();
  const rows = [
    s.phone && { icon: Phone, label: 'Téléphone', value: <a href={`tel:${s.phone}`}>{formatPhone(s.phone)}</a> },
    s.email && { icon: Mail, label: 'Email', value: <a href={`mailto:${s.email}`}>{s.email}</a> },
    s.address && { icon: MapPin, label: 'Adresse', value: <span className="whitespace-pre-line">{s.address}</span> },
  ].filter((r) => !!r);
  return (
    <div className="container-page pt-14">
      <h1 className="text-[clamp(2.25rem,1.6rem+2.4vw,3.5rem)] leading-none">Contact</h1>
      <p className="mt-4 max-w-xl text-lg text-muted-foreground">Pour une commande en cours, gardez son numéro à portée de main.</p>
      {rows.length ? (
        <ul className="mt-10 grid gap-8 sm:grid-cols-3">
          {rows.map(({ icon: Icon, label, value }) => (
            <li key={label} className="border-t-2 border-navy pt-5">
              <Icon className="size-6 text-slate" aria-hidden="true" />
              <p className="mt-3 text-muted-foreground">{label}</p>
              <p className="text-lg text-navy [&_a]:break-words [&_a]:underline [&_a]:underline-offset-4">{value}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-10 text-lg">Les coordonnées de la boutique seront bientôt publiées ici.</p>
      )}
      <Button className="mt-12" variant="outline" asChild>
        <Link href="/suivi-commande">Suivre une commande</Link>
      </Button>
    </div>
  );
}
