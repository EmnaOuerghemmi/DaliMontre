import { type Gender, Prisma, PrismaClient } from '@prisma/client';
import { slugify } from '../src/common/slug';
import { loadEnvFiles } from '../src/config/env-files';
import { createAdapter } from '../src/prisma/prisma.service';

/**
 * Catalogue de démonstration pour le développement. Marques et produits fictifs, photos Unsplash.
 * Aucun client, avis ni commande n'est inventé : ces données ne viennent que de l'utilisation réelle.
 */
const photo = (id: string) => `https://images.unsplash.com/photo-${id}?w=1200&q=80&auto=format&fit=crop`;

const CATEGORIES = [
  ['Montres', 'Montres classiques, automatiques et connectées', '1524592094714-0f0654e20314'],
  ['Bracelets', 'Chaînes, joncs et bracelets fins', '1602173574767-37ac01994b2a'],
  ['Colliers', 'Perles, pendentifs et chaînes fines', '1611085583191-a3b181a88401'],
  ['Bagues et boucles', 'Bagues et boucles d’oreilles fantaisie', '1617038220319-276d3cfab638'],
  ['Lunettes', 'Lunettes de soleil', '1511499767150-a48a237f0083'],
  ['Maroquinerie', 'Portefeuilles, ceintures et sacs', '1627123424574-724758594e93'],
] as const;

const BRANDS = [
  ['Carthel', 'Montres habillées aux cadrans épurés.'],
  ['Nord 34', 'Montres de sport et chronographes.'],
  ['Atelier Zaya', 'Bijoux fantaisie dessinés pour être portés chaque jour.'],
  ['Medina & Fils', 'Petite maroquinerie en cuir.'],
] as const;

interface DemoProduct {
  name: string;
  category: (typeof CATEGORIES)[number][0];
  brand: (typeof BRANDS)[number][0];
  gender: Gender;
  price: string;
  sale?: string;
  stock?: number;
  image: string;
  description: string;
  specs: [string, string][];
  variants?: [name: string, hex: string | null, stock: number, delta?: string][];
}

const watch = (movement: string, diameter: string, strap: string, water: string): [string, string][] => [
  ['Mouvement', movement],
  ['Diamètre du boîtier', diameter],
  ['Bracelet', strap],
  ['Étanchéité', water],
  ['Garantie', '2 ans'],
];

const PRODUCTS: DemoProduct[] = [
  { name: 'Carthel Ligne 36', category: 'Montres', brand: 'Carthel', gender: 'WOMEN', price: '289', image: '1524592094714-0f0654e20314', description: 'Un cadran blanc sans chiffres et un boîtier doré rose. Sa finesse lui permet de passer sous une manche ajustée.', specs: watch('Quartz', '36 mm', 'Cuir taupe', '3 ATM'), variants: [['Cuir taupe', '#8B7560', 8], ['Cuir noir', '#1B1B1D', 5], ['Cuir bordeaux', '#6B2230', 0]] },
  { name: 'Carthel Rosée chronographe', category: 'Montres', brand: 'Carthel', gender: 'WOMEN', price: '449', sale: '379', stock: 6, image: '1522312346375-d1a52e2b99b3', description: 'Cadran nacré rose et trois compteurs discrets. Le chronographe mesure jusqu’à trente minutes.', specs: watch('Quartz chronographe', '38 mm', 'Cuir brun', '5 ATM') },
  { name: 'Carthel Squelette', category: 'Montres', brand: 'Carthel', gender: 'MEN', price: '890', stock: 3, image: '1524805444758-089113d48a6d', description: 'Une ouverture dans le cadran laisse voir battre le balancier. Le mouvement se remonte avec les gestes de la journée.', specs: watch('Automatique, réserve de 42 h', '41 mm', 'Cuir cognac', '5 ATM') },
  { name: 'Carthel Héritage bleu', category: 'Montres', brand: 'Carthel', gender: 'UNISEX', price: '420', stock: 9, image: '1585123334904-845d60e97b29', description: 'Inspirée des montres des années soixante : cadran crème, index appliqués et bracelet bleu ardoise.', specs: watch('Automatique, réserve de 38 h', '37 mm', 'Cuir bleu', '3 ATM') },
  { name: 'Carthel Minuit', category: 'Montres', brand: 'Carthel', gender: 'MEN', price: '560', sale: '495', stock: 4, image: '1619134778706-7015533a6150', description: 'Cadran bleu nuit soleillé et boîtier doré. Une montre de cérémonie qui se porte aussi en semaine.', specs: watch('Automatique, réserve de 42 h', '40 mm', 'Cuir bleu nuit', '5 ATM') },
  { name: 'Carthel Gousset', category: 'Montres', brand: 'Carthel', gender: 'UNISEX', price: '240', stock: 5, image: '1509048191080-d2984bad6ae5', description: 'Montre de poche à chiffres romains, avec sa chaîne. Petite seconde indépendante à six heures.', specs: [['Mouvement', 'Mécanique à remontage manuel'], ['Diamètre du boîtier', '45 mm'], ['Chaîne', 'Acier, 35 cm'], ['Garantie', '2 ans']] },
  { name: 'Nord 34 Côte', category: 'Montres', brand: 'Nord 34', gender: 'MEN', price: '340', stock: 12, image: '1533139502658-0198f920d8e8', description: 'Un cadran noir lisible en plein soleil et un bracelet qui sèche vite. Pensée pour la mer et les week-ends.', specs: watch('Quartz', '40 mm', 'Silicone noir', '10 ATM') },
  { name: 'Nord 34 Circuit', category: 'Montres', brand: 'Nord 34', gender: 'MEN', price: '620', sale: '540', stock: 7, image: '1539874754764-5a96559165b0', description: 'Chronographe à compteurs contrastés et échelle tachymétrique sur la lunette.', specs: watch('Quartz chronographe', '42 mm', 'Cuir perforé noir', '10 ATM') },
  { name: 'Nord 34 Relief', category: 'Montres', brand: 'Nord 34', gender: 'MEN', price: '690', stock: 0, image: '1614164185128-e4ec99c436d7', description: 'Boîtier massif, cadran à étages et bracelet renforcé, pour ceux qui ne quittent jamais leur montre.', specs: watch('Quartz chronographe', '45 mm', 'Silicone renforcé', '20 ATM') },
  { name: 'Nord 34 Blanche connectée', category: 'Montres', brand: 'Nord 34', gender: 'UNISEX', price: '399', stock: 10, image: '1523275335684-37898b6baf30', description: 'Écran rond, suivi du sommeil et de l’activité. Une charge tient environ sept jours.', specs: [['Compatibilité', 'Android et iOS'], ['Autonomie', '7 jours'], ['Diamètre du boîtier', '42 mm'], ['Bracelet', 'Silicone blanc'], ['Garantie', '1 an']] },
  { name: 'Jonc Dentelle', category: 'Bracelets', brand: 'Atelier Zaya', gender: 'WOMEN', price: '85', stock: 14, image: '1611591437281-460bfbe1220a', description: 'Un jonc ajouré doré rose, serti de zircons. Son fermoir de sécurité évite les ouvertures accidentelles.', specs: [['Matière', 'Laiton doré rose'], ['Pierres', 'Oxyde de zirconium'], ['Diamètre intérieur', '58 mm']] },
  { name: 'Bracelet Maillon', category: 'Bracelets', brand: 'Atelier Zaya', gender: 'UNISEX', price: '69', sale: '55', image: '1602173574767-37ac01994b2a', description: 'Une chaîne à gros maillons, à porter seule ou à côté d’une montre.', specs: [['Matière', 'Acier inoxydable doré'], ['Largeur', '9 mm']], variants: [['17 cm', null, 6], ['19 cm', null, 9], ['21 cm', null, 4, '5']] },
  { name: 'Collier Perles du Lac', category: 'Colliers', brand: 'Atelier Zaya', gender: 'WOMEN', price: '129', stock: 8, image: '1515562141207-7a88fb7ce338', description: 'Un rang de perles nacrées et un fermoir serti. Il est livré dans son écrin.', specs: [['Matière', 'Perles de verre nacré'], ['Longueur', '45 cm']] },
  { name: 'Collier Goutte', category: 'Colliers', brand: 'Atelier Zaya', gender: 'WOMEN', price: '75', stock: 18, image: '1611085583191-a3b181a88401', description: 'Une chaîne très fine et une seule perle. Il se superpose facilement à d’autres colliers.', specs: [['Matière', 'Acier inoxydable doré'], ['Longueur', '42 cm, réglable']] },
  { name: 'Sautoir Croissant', category: 'Colliers', brand: 'Atelier Zaya', gender: 'WOMEN', price: '98', sale: '79', stock: 5, image: '1599643478518-a784e5dc4c8f', description: 'Un sautoir avec un pendentif croissant et un cristal bleu vert.', specs: [['Matière', 'Laiton doré'], ['Longueur', '70 cm']] },
  { name: 'Bague Couronne', category: 'Bagues et boucles', brand: 'Atelier Zaya', gender: 'WOMEN', price: '110', image: '1605100804763-247f67b3557e', description: 'Une pierre centrale entourée d’un double halo, sur un anneau ouvert en deux branches.', specs: [['Matière', 'Laiton rhodié'], ['Pierres', 'Oxyde de zirconium']], variants: [['Taille 52', null, 4], ['Taille 54', null, 6], ['Taille 56', null, 2]] },
  { name: 'Boucles Saphir', category: 'Bagues et boucles', brand: 'Atelier Zaya', gender: 'WOMEN', price: '92', stock: 7, image: '1535632066927-ab7c9ab60908', description: 'Des boucles pendantes à cristaux bleus, pour les soirées et les mariages.', specs: [['Matière', 'Laiton rhodié'], ['Pierres', 'Cristal'], ['Hauteur', '4 cm']] },
  { name: 'Créoles Torsade', category: 'Bagues et boucles', brand: 'Atelier Zaya', gender: 'WOMEN', price: '59', stock: 20, image: '1617038220319-276d3cfab638', description: 'De petites créoles torsadées, légères et faciles à porter toute la journée.', specs: [['Matière', 'Acier inoxydable doré'], ['Diamètre', '18 mm']] },
  { name: 'Lunettes Sidi', category: 'Lunettes', brand: 'Nord 34', gender: 'UNISEX', price: '149', sale: '119', stock: 11, image: '1511499767150-a48a237f0083', description: 'Une monture ronde en métal doré et des verres vert foncé, de catégorie 3.', specs: [['Protection', 'UV400, catégorie 3'], ['Monture', 'Métal doré'], ['Largeur des verres', '50 mm']] },
  { name: 'Portefeuille Souk', category: 'Maroquinerie', brand: 'Medina & Fils', gender: 'MEN', price: '95', stock: 16, image: '1627123424574-724758594e93', description: 'Un portefeuille compact en cuir patiné, avec six emplacements pour cartes et une poche à billets.', specs: [['Matière', 'Cuir de vachette'], ['Dimensions', '11 × 9 cm']] },
  { name: 'Ceinture Tanneur', category: 'Maroquinerie', brand: 'Medina & Fils', gender: 'MEN', price: '89', image: '1624222247344-550fb60583dc', description: 'Une ceinture en cuir pleine fleur à boucle en acier. Le cuir fonce avec le temps.', specs: [['Matière', 'Cuir pleine fleur'], ['Largeur', '35 mm']], variants: [['90 cm', null, 5], ['100 cm', null, 8], ['110 cm', null, 3]] },
  { name: 'Sac à dos Rade', category: 'Maroquinerie', brand: 'Medina & Fils', gender: 'UNISEX', price: '210', stock: 6, image: '1553062407-98eeb64c6a62', description: 'Un sac bleu marine épuré avec une poche rembourrée pour ordinateur de 15 pouces.', specs: [['Matière', 'Toile déperlante'], ['Volume', '18 litres']] },
];

async function main() {
  loadEnvFiles();
  if (process.env.NODE_ENV === 'production') throw new Error('Les données de démonstration sont interdites en production.');
  const prisma = new PrismaClient({ adapter: createAdapter(process.env.DATABASE_URL!) });
  try {
    if (await prisma.product.count()) {
      console.log('Le catalogue contient déjà des produits : rien n’a été ajouté.');
      return;
    }
    const categories = new Map<string, string>();
    for (const [position, [name, description, image]] of CATEGORIES.entries()) {
      const c = await prisma.category.upsert({
        where: { name },
        create: { name, slug: slugify(name), description, imageUrl: photo(image), position },
        update: {},
      });
      categories.set(name, c.id);
    }
    const brands = new Map<string, string>();
    for (const [position, [name, description]] of BRANDS.entries()) {
      const b = await prisma.brand.upsert({ where: { name }, create: { name, slug: slugify(name), description, position }, update: {} });
      brands.set(name, b.id);
    }
    for (const [i, p] of PRODUCTS.entries()) {
      const sku = `DEMO-${String(i + 1).padStart(3, '0')}`;
      const price = new Prisma.Decimal(p.price);
      const salePrice = p.sale ? new Prisma.Decimal(p.sale) : null;
      await prisma.product.create({
        data: {
          name: p.name,
          slug: slugify(p.name),
          description: p.description,
          sku,
          gender: p.gender,
          price,
          salePrice,
          effectivePrice: salePrice ?? price,
          stock: p.variants ? p.variants.reduce((n, x) => n + x[2], 0) : (p.stock ?? 0),
          specs: p.specs.map(([label, value]) => ({ label, value })),
          isPublished: true,
          // Dates espacées pour que le tri « Nouveautés » ait un sens et mélange les catégories.
          createdAt: new Date(Date.now() - ((i * 7) % PRODUCTS.length) * 86_400_000),
          categoryId: categories.get(p.category)!,
          brandId: brands.get(p.brand)!,
          images: { create: [{ url: photo(p.image), alt: p.name, position: 0 }] },
          variants: { create: (p.variants ?? []).map(([name, colorHex, stock, delta], j) => ({ name, colorHex, stock, priceDelta: delta ?? 0, sku: `${sku}-${j + 1}`, position: j })) },
        },
      });
    }
    console.log(`${PRODUCTS.length} produits de démonstration ajoutés.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
