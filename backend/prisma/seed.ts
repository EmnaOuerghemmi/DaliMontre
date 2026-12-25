import { hash } from '@node-rs/argon2';
import { PrismaClient } from '@prisma/client';
import { loadEnvFiles } from '../src/config/env-files';
import { createAdapter } from '../src/prisma/prisma.service';

/** Données indispensables, en production comme en développement : rôles, paramètres, premier administrateur. */
async function main() {
  loadEnvFiles();
  const prisma = new PrismaClient({ adapter: createAdapter(process.env.DATABASE_URL!) });
  try {
    for (const name of ['CUSTOMER', 'ADMIN'] as const) {
      await prisma.role.upsert({ where: { name }, create: { name }, update: {} });
    }
    await prisma.storeSettings.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });

    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    if (!email || !password) {
      console.log('ADMIN_EMAIL ou ADMIN_PASSWORD absent : aucun administrateur créé.');
      return;
    }
    if (password.length < 12) throw new Error('ADMIN_PASSWORD doit contenir au moins 12 caractères.');
    // Un compte existant n'est jamais modifié : relancer le script ne réinitialise pas un mot de passe.
    if (await prisma.user.findUnique({ where: { email } })) {
      console.log(`Le compte ${email} existe déjà, il reste inchangé.`);
      return;
    }
    await prisma.user.create({
      data: { email, passwordHash: await hash(password), firstName: 'Admin', lastName: 'Boutique', role: { connect: { name: 'ADMIN' } } },
    });
    console.log(`Administrateur créé : ${email}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
