import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSettings } from '@/lib/api/server';
import { formatPhone, formatPrice } from '@/lib/format';
import type { StoreSettings } from '@/types/api';

type Props = { params: Promise<{ slug: string }> };
interface Block {
  title: string;
  body: React.ReactNode;
}
const missing = (label: string) => <em className="text-muted-foreground">{label} à renseigner dans les réglages de la boutique</em>;
const contact = (s: StoreSettings) => (
  <>
    {s.email ? <a href={`mailto:${s.email}`}>{s.email}</a> : missing('Email')}
    {s.phone && (
      <>
        {' '}
        ou <a href={`tel:${s.phone}`}>{formatPhone(s.phone)}</a>
      </>
    )}
  </>
);
const shipping = (s: StoreSettings) => (
  <>
    {Number(s.shippingFee) > 0 ? `Les frais de livraison sont de ${formatPrice(s.shippingFee)}` : 'La livraison est offerte'}
    {Number(s.shippingFee) > 0 && s.freeShippingThreshold && `, offerts dès ${formatPrice(s.freeShippingThreshold)} d’achat`}. Ils sont affichés avant la validation de la commande.
  </>
);

const PAGES: Record<string, { title: string; blocks: (s: StoreSettings) => Block[] }> = {
  livraison: {
    title: 'Livraison et paiement',
    blocks: (s) => [
      { title: 'Zones et délais', body: s.deliveryInfo || 'Nous livrons dans les 24 gouvernorats de Tunisie.' },
      { title: 'Frais de livraison', body: shipping(s) },
      { title: 'Paiement', body: 'Vous payez en espèces au livreur, à la réception du colis. Aucun paiement n’est demandé en ligne.' },
      {
        title: 'Suivi',
        body: (
          <>
            Chaque étape apparaît dans votre compte. Sans compte, utilisez la page <Link href="/suivi-commande">Suivre une commande</Link> avec votre numéro et votre email.
          </>
        ),
      },
    ],
  },
  retours: {
    title: 'Retours et remboursements',
    blocks: (s) => [
      { title: 'Délai', body: 'Vous disposez de 10 jours ouvrables à partir de la réception pour renoncer à votre achat, sans donner de motif, conformément à la loi n° 2000-83 du 9 août 2000.' },
      { title: 'Comment faire', body: <>Contactez-nous avec votre numéro de commande : {contact(s)}. Nous vous indiquons où renvoyer l’article. Il doit être complet, dans son emballage et sans trace d’usage.</> },
      { title: 'Remboursement', body: 'Le montant de l’article vous est remboursé dans les 10 jours ouvrables qui suivent la réception du retour. Les frais de renvoi sont à votre charge, sauf si l’article est défectueux ou différent de votre commande.' },
      { title: 'Colis abîmé ou erreur', body: 'Vous pouvez refuser le colis devant le livreur. Vous ne payez alors rien.' },
    ],
  },
  'conditions-generales': {
    title: 'Conditions de vente',
    blocks: (s) => [
      { title: 'Vendeur', body: <>{s.legalName ?? s.storeName}, {s.address ?? missing('Adresse')}. Contact : {contact(s)}.</> },
      { title: 'Produits et prix', body: 'Les prix sont affichés en dinars tunisiens, toutes taxes comprises. Le prix appliqué est celui affiché au moment de la validation de la commande.' },
      { title: 'Commande', body: 'La commande est enregistrée quand vous touchez « Confirmer la commande ». Nous vous appelons ensuite pour la confirmer. La vente est conclue à cette confirmation.' },
      { title: 'Disponibilité', body: 'Les articles sont réservés dès l’enregistrement de la commande. Si l’un d’eux s’avère indisponible, nous vous prévenons et annulons la commande sans frais.' },
      { title: 'Paiement', body: 'Le paiement s’effectue en espèces, à la livraison.' },
      { title: 'Livraison', body: shipping(s) },
      { title: 'Droit de rétractation', body: <>Vous disposez de 10 jours ouvrables après réception pour renoncer à votre achat. Les modalités figurent dans la page <Link href="/pages/retours">Retours et remboursements</Link>.</> },
      { title: 'Droit applicable', body: 'Ces conditions sont soumises au droit tunisien. En cas de litige, contactez-nous d’abord pour chercher un accord amiable.' },
    ],
  },
  confidentialite: {
    title: 'Confidentialité',
    blocks: (s) => [
      { title: 'Données collectées', body: 'Pour une commande : nom, téléphone, email et adresse de livraison. Pour un compte : nom, email, téléphone facultatif et mot de passe, conservé sous une forme qui ne permet pas de le relire. Dans la communauté : vos publications, commentaires et images.' },
      { title: 'Utilisation', body: 'Ces données servent à préparer, livrer et suivre vos commandes, à répondre à vos demandes et, si vous vous y inscrivez, à vous envoyer la newsletter.' },
      { title: 'Destinataires', body: 'Le transporteur reçoit les coordonnées nécessaires à la livraison. L’envoi des emails et l’hébergement des images passent par des prestataires techniques. Vos données ne sont pas vendues.' },
      { title: 'Cookies', body: 'Le site utilise seulement des cookies nécessaires : votre session et votre panier. Il n’y a ni publicité ni mesure d’audience.' },
      { title: 'Vos droits', body: <>La loi organique n° 2004-63 du 27 juillet 2004 vous permet de consulter, corriger ou faire supprimer vos données. Écrivez-nous : {contact(s)}.</> },
    ],
  },
  'mentions-legales': {
    title: 'Mentions légales',
    blocks: (s) => [
      { title: 'Éditeur', body: s.legalName ?? missing('Raison sociale') },
      { title: 'Adresse', body: s.address ?? missing('Adresse') },
      { title: 'Matricule fiscal', body: s.taxId ?? missing('Matricule fiscal') },
      { title: 'Registre national des entreprises', body: s.tradeRegister ?? missing('Numéro') },
      { title: 'Contact', body: contact(s) },
    ],
  },
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: Object.hasOwn(PAGES, slug) ? PAGES[slug]!.title : undefined, alternates: { canonical: `/pages/${slug}` } };
}

export default async function InfoPage({ params }: Props) {
  const { slug } = await params;
  if (!Object.hasOwn(PAGES, slug)) notFound();
  const page = PAGES[slug]!;
  return (
    <div className="container-page pt-14">
      <h1 className="text-[clamp(2.25rem,1.6rem+2.4vw,3.5rem)] leading-none">{page.title}</h1>
      <dl className="mt-10 max-w-4xl divide-y border-y">
        {page.blocks(await getSettings()).map((b) => (
          <div key={b.title} className="grid gap-x-10 gap-y-2 py-6 md:grid-cols-[14rem_1fr]">
            <dt className="font-display text-xl text-navy">{b.title}</dt>
            <dd className="max-w-[65ch] text-lg leading-relaxed [&_a]:text-navy [&_a]:underline [&_a]:underline-offset-4">{b.body}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
