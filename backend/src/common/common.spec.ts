import { Prisma } from '@prisma/client';
import { envSchema } from '../config/env';
import { directDatabaseUrl } from '../config/env-files';
import { orderEmail, type OrderWithItems } from '../integrations/resend/templates/order.templates';
import { renderEmail } from '../integrations/resend/templates/layout';
import { detectImageExtension } from '../modules/uploads/image-type';
import { displayMoney } from './money';
import { slugify, uniqueSlug } from './slug';
import { v } from './validation';

describe('validation', () => {
  it.each(['20 123 456', '+216 20123456', '0021620123456', '20.123.456'])('normalise le téléphone %s', (x) => expect(v.phone.parse(x)).toBe('+21620123456'));
  it.each(['1234567', '10123456', '+33612345678', 'abc'])('refuse le téléphone %s', (x) => expect(v.phone.safeParse(x).success).toBe(false));
  it('limite les montants à trois décimales', () => {
    expect(v.money.safeParse('129.905').success).toBe(true);
    expect(v.money.safeParse('1.2345').success).toBe(false);
    expect(v.money.safeParse(-1).success).toBe(false);
  });
  it('n’accepte que des liens https', () => expect(v.optionalUrl.safeParse('javascript:alert(1)').success).toBe(false));
});

describe('slug', () => {
  it('retire accents et ponctuation', () => expect(slugify('Édition Été & Hiver n°2')).toBe('edition-ete-et-hiver-n-2'));
  it('numérote les doublons', async () => expect(await uniqueSlug('Montre', async (s) => ['montre', 'montre-2'].includes(s))).toBe('montre-3'));
});

describe('images', () => {
  it('identifie le contenu réel', () => {
    expect(detectImageExtension(Buffer.from([0xff, 0xd8, 0xff, ...Array(12).fill(0)]))).toBe('jpg');
    expect(detectImageExtension(Buffer.from('<svg onload="alert(1)"></svg>'))).toBeNull();
  });
});

describe('emails', () => {
  it('affiche les montants en dinars', () => expect(displayMoney(new Prisma.Decimal('1129.9'))).toBe('1\u00a0129,900\u00a0DT'));
  it('échappe les données saisies par le client', () => {
    const order = {
      firstName: '<script>x</script>', lastName: 'T', number: '2612-ABC', addressLine: '"><img src=x>', city: 'Tunis', governorate: 'Tunis', postalCode: null,
      subtotal: new Prisma.Decimal(1), shippingFee: new Prisma.Decimal(0), total: new Prisma.Decimal(1),
      items: [{ name: '<b>Montre</b>', variantName: null, quantity: 1, lineTotal: new Prisma.Decimal(1) }],
    } as unknown as OrderWithItems;
    const html = renderEmail({ storeName: 'Boutique', siteUrl: 'https://x.tn', phone: null, email: null }, orderEmail(order, 'PENDING', 'https://x.tn', null));
    // La seule image autorisée est le logo du gabarit.
    expect(html.match(/<img[^>]*>/g)).toEqual([expect.stringContaining('src="https://x.tn/brand/email-symbole.png"')]);
    expect(html).not.toMatch(/<script>|<b>/);
    expect(html).toContain('&lt;script&gt;');
  });
});

describe('connexion directe pour les migrations', () => {
  const pooled = 'postgresql://u:p@ep-x-pooler.c-9.eu-central-1.aws.neon.tech/neondb?sslmode=require';
  const direct = 'postgresql://u:p@ep-x.c-9.eu-central-1.aws.neon.tech/neondb?sslmode=require';
  it('remplace la connexion groupée de la même base', () => expect(directDatabaseUrl({ DATABASE_URL: pooled, DATABASE_URL_UNPOOLED: direct })).toBe(direct));
  it('ne détourne jamais une autre base vers Neon', () => {
    const local = 'postgresql://montres:x@localhost:5434/montres_test?schema=w1';
    expect(directDatabaseUrl({ DATABASE_URL: local, DATABASE_URL_UNPOOLED: direct })).toBe(local);
    expect(directDatabaseUrl({ DATABASE_URL: local })).toBe(local);
  });
});

describe('configuration', () => {
  const base = { DATABASE_URL: 'x', JWT_ACCESS_SECRET: 'a'.repeat(32), FRONTEND_URL: 'https://x.tn/' };
  it('exige Cloudinary en production seulement', () => {
    expect(envSchema.safeParse({ ...base, NODE_ENV: 'development' }).success).toBe(true);
    expect(envSchema.safeParse({ ...base, NODE_ENV: 'production' }).success).toBe(false);
  });
});
