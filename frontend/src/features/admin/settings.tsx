'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Trash2, Users } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Controller, type FieldPath, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { AdminPage, Panel } from '@/components/admin/admin-page';
import { DataTable } from '@/components/admin/data-table';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { applyServerError, Field, SubmitButton } from '@/components/shared/field';
import { ImageUploader, type PickedImage } from '@/components/shared/image-uploader';
import { ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useApi } from '@/hooks/use-api';
import { api } from '@/lib/api/client';
import { formatDate } from '@/lib/format';
import { amount, optionalAmount, optionalEmail, optionalText, text } from '@/lib/validation/schemas';
import type { AdminSettings, Paginated } from '@/types/api';

const optionalUrl = z.union([z.literal(''), z.url({ protocol: /^https$/, error: 'Adresse commençant par https://' })]);
const schema = z.object({
  storeName: text(60),
  email: optionalEmail,
  phone: optionalText(30),
  address: optionalText(300),
  legalName: optionalText(150),
  taxId: optionalText(50),
  tradeRegister: optionalText(50),
  facebookUrl: optionalUrl,
  instagramUrl: optionalUrl,
  tiktokUrl: optionalUrl,
  heroTitle: text(80),
  heroText: text(240),
  shippingFee: amount,
  freeShippingThreshold: optionalAmount,
  deliveryInfo: text(500),
  newsletterEnabled: z.boolean(),
  newsletterText: text(200),
  emailsEnabled: z.boolean(),
  emailFromName: text(60),
  emailReplyTo: optionalEmail,
  adminAlertEmail: optionalEmail,
});
type Values = z.input<typeof schema>;

export function AdminSettingsPage() {
  const { data, error, reload } = useApi<AdminSettings>('/admin/settings');
  return (
    <AdminPage title="Paramètres">
      <Tabs defaultValue="boutique">
        <TabsList className="mb-3 bg-white group-data-[orientation=horizontal]/tabs:h-11 max-sm:w-full max-[359px]:*:px-1 max-[359px]:*:text-[.8rem]">
          <TabsTrigger value="boutique">Boutique</TabsTrigger>
          <TabsTrigger value="abonnes">Abonnés à la newsletter</TabsTrigger>
        </TabsList>
        <TabsContent value="boutique">{error ? <ErrorState message={error} onRetry={reload} /> : data ? <SettingsForm settings={data} /> : <Skeleton className="h-96 bg-white" />}</TabsContent>
        <TabsContent value="abonnes">
          <Subscribers />
        </TabsContent>
      </Tabs>
    </AdminPage>
  );
}

const picked = (url: string | null, publicId: string | null): PickedImage[] => (url ? [{ url, publicId }] : []);

function SettingsForm({ settings: s }: { settings: AdminSettings }) {
  const router = useRouter();
  const [logo, setLogo] = useState(picked(s.logoUrl, s.logoPublicId));
  const [hero, setHero] = useState(picked(s.heroImageUrl, s.heroImagePublicId));
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      storeName: s.storeName,
      email: s.email ?? '',
      phone: s.phone ?? '',
      address: s.address ?? '',
      legalName: s.legalName ?? '',
      taxId: s.taxId ?? '',
      tradeRegister: s.tradeRegister ?? '',
      facebookUrl: s.facebookUrl ?? '',
      instagramUrl: s.instagramUrl ?? '',
      tiktokUrl: s.tiktokUrl ?? '',
      heroTitle: s.heroTitle,
      heroText: s.heroText,
      shippingFee: s.shippingFee.replace('.', ','),
      freeShippingThreshold: s.freeShippingThreshold?.replace('.', ',') ?? '',
      deliveryInfo: s.deliveryInfo,
      newsletterEnabled: s.newsletterEnabled,
      newsletterText: s.newsletterText,
      emailsEnabled: s.emailsEnabled,
      emailFromName: s.emailFromName,
      emailReplyTo: s.emailReplyTo ?? '',
      adminAlertEmail: s.adminAlertEmail ?? '',
    } satisfies Values,
  });
  const { errors, isSubmitting } = form.formState;
  const input = (name: FieldPath<Values>, label: string, extra: { optional?: boolean; hint?: string; placeholder?: string; long?: boolean } = {}) => {
    const { placeholder, long, ...field } = extra;
    return (
      <Field label={label} error={errors[name]?.message} {...field}>
        {long ? <Textarea rows={3} placeholder={placeholder} {...form.register(name)} /> : <Input placeholder={placeholder} {...form.register(name)} />}
      </Field>
    );
  };
  const toggle = (name: 'newsletterEnabled' | 'emailsEnabled', label: string) => (
    <Controller
      control={form.control}
      name={name}
      render={({ field }) => (
        <Label className="flex items-center gap-3 text-base font-normal">
          <Switch checked={field.value} onCheckedChange={field.onChange} /> {label}
        </Label>
      )}
    />
  );

  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={form.handleSubmit(async (values) => {
        try {
          await api('/admin/settings', { method: 'PUT', body: { ...values, logoPublicId: logo[0]?.publicId ?? null, heroImagePublicId: hero[0]?.publicId ?? null } });
          toast.success('Paramètres enregistrés', { description: 'La boutique se met à jour en moins d’une minute.' });
          router.refresh();
        } catch (error) {
          applyServerError(error, form);
        }
      })}
    >
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Panel title="Identité" className="grid gap-5">
          {input('storeName', 'Nom de la boutique')}
          <div className="grid gap-2">
            <p className="font-medium text-navy">Logo</p>
            <ImageUploader max={1} value={logo} onChange={setLogo} label="Ajouter un logo" />
            <p className="text-sm text-muted-foreground">Facultatif. Sans image, le logo dessiné pour le site est affiché avec le nom de la boutique.</p>
          </div>
        </Panel>
        <Panel title="Bannière d’accueil" className="grid gap-5">
          {input('heroTitle', 'Titre')}
          {input('heroText', 'Texte', { long: true })}
          <div className="grid gap-2">
            <p className="font-medium text-navy">Image du cadran</p>
            <ImageUploader max={1} value={hero} onChange={setHero} />
            <p className="text-sm text-muted-foreground">Facultative. Les aiguilles restent affichées par-dessus.</p>
          </div>
        </Panel>
        <Panel title="Contact" className="grid gap-5">
          {input('email', 'Email', { optional: true })}
          {input('phone', 'Téléphone', { optional: true })}
          {input('address', 'Adresse', { optional: true, long: true })}
          {input('instagramUrl', 'Instagram', { optional: true, placeholder: 'https://instagram.com/…' })}
          {input('facebookUrl', 'Facebook', { optional: true, placeholder: 'https://facebook.com/…' })}
          {input('tiktokUrl', 'TikTok', { optional: true, placeholder: 'https://tiktok.com/@…' })}
        </Panel>
        <div className="grid gap-4">
          <Panel title="Livraison" className="grid gap-5">
            {input('shippingFee', 'Frais de livraison (DT)')}
            {input('freeShippingThreshold', 'Livraison offerte à partir de (DT)', { optional: true })}
            {input('deliveryInfo', 'Informations affichées aux clients', { long: true })}
          </Panel>
          <Panel title="Mentions légales" className="grid gap-5">
            {input('legalName', 'Raison sociale', { optional: true })}
            {input('taxId', 'Matricule fiscal', { optional: true })}
            {input('tradeRegister', 'Numéro au registre des entreprises', { optional: true })}
          </Panel>
        </div>
        <Panel title="Emails" className="grid gap-5">
          {toggle('emailsEnabled', 'Envoyer les emails aux clients')}
          {input('emailFromName', 'Nom de l’expéditeur')}
          {input('emailReplyTo', 'Adresse de réponse', { optional: true })}
          {input('adminAlertEmail', 'Adresse prévenue à chaque commande', { optional: true })}
        </Panel>
        <Panel title="Newsletter" className="grid gap-5">
          {toggle('newsletterEnabled', 'Afficher l’inscription sur l’accueil')}
          {input('newsletterText', 'Texte d’invitation')}
        </Panel>
      </div>
      <div className="sticky bottom-0 -mx-1 flex justify-end bg-mist/95 px-1 py-3">
        <SubmitButton pending={isSubmitting} className="max-sm:w-full">Enregistrer les paramètres</SubmitButton>
      </div>
    </form>
  );
}

function Subscribers() {
  const [page, setPage] = useState(1);
  const result = useApi<Paginated<{ id: string; email: string; createdAt: string }>>(`/admin/newsletter?limit=20&page=${page}`);
  return (
    <DataTable
      result={result}
      unit={['abonné']}
      onPage={setPage}
      empty={{ icon: Users, title: 'Aucun abonné', text: 'Les adresses laissées sur l’accueil arrivent ici.' }}
      columns={[
        { header: 'Email', cell: (s) => s.email },
        { header: 'Inscription', cell: (s) => formatDate(s.createdAt) },
        {
          header: 'Action',
          align: 'right',
          cell: (s) => (
            <ConfirmDialog
              trigger={
                <Button size="icon-sm" variant="ghost" aria-label={`Retirer ${s.email}`}>
                  <Trash2 />
                </Button>
              }
              title="Retirer cet abonné ?"
              description={s.email}
              confirmLabel="Retirer"
              destructive
              onConfirm={async () => {
                await api(`/admin/newsletter/${s.id}`, { method: 'DELETE' });
                toast.success('Abonné retiré');
                result.reload();
              }}
            />
          ),
        },
      ]}
    />
  );
}
