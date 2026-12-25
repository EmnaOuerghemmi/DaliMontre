import { expect, test } from '@playwright/test';
import { adminPage, customerPage, imageLoads } from './helpers';

test('publier, aimer, commenter, signaler, modérer', async ({ browser }) => {
  const { page: author } = await customerPage(browser, 'Leila');
  const title = `Ma première montre ${Date.now()}`;
  await author.goto('/communaute');
  const photo = await author.screenshot();
  await author.getByRole('button', { name: 'Écrire une publication' }).first().click();
  await author.getByLabel('Titre').fill(title);
  await author.getByLabel('Message').fill('Portée tous les jours depuis un mois.');
  await author.getByTestId('image-input').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: photo });
  await expect(author.getByRole('button', { name: 'Retirer l’image' })).toBeVisible();
  await author.getByRole('button', { name: 'Publier' }).click();
  await expect(author.getByRole('heading', { level: 1, name: title })).toBeVisible();
  await imageLoads(author, 'img[alt="Photo jointe à la publication"]');
  await author.getByRole('button', { name: 'Actions sur la publication' }).click();
  await author.getByRole('button', { name: 'Modifier' }).click();
  await author.getByLabel('Message').fill('Portée tous les jours depuis deux mois.');
  await author.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(author.getByText('depuis deux mois')).toBeVisible();

  const { page: reader } = await customerPage(browser, 'Nour');
  await reader.goto(author.url());
  await reader.getByRole('button', { name: 'J’aime' }).click();
  await expect(reader.getByRole('button', { name: '1 j’aime' })).toHaveAttribute('aria-pressed', 'true');
  await reader.getByLabel('Votre commentaire').fill('Très élégante.');
  await reader.getByRole('button', { name: 'Commenter' }).click();
  await expect(reader.getByTestId('comment')).toContainText('Très élégante.');
  await expect(reader.getByRole('button', { name: 'Actions sur la publication' })).toHaveCount(0);
  await reader.getByRole('button', { name: 'Signaler la publication' }).click();
  await reader.getByLabel('Sans rapport avec la boutique').check();
  await reader.getByRole('button', { name: 'Envoyer le signalement' }).click();
  await expect(reader.getByText('Signalement transmis')).toBeVisible();

  const admin = await adminPage(browser);
  await admin.goto('/admin/communaute?onglet=signalements');
  const row = admin.getByTestId('admin-row').filter({ hasText: title });
  await row.getByRole('button', { name: 'Masquer la publication' }).click();
  await admin.getByRole('alertdialog').getByRole('button', { name: 'Masquer la publication' }).click();
  await expect(row).toHaveCount(0);
  await reader.goto('/communaute');
  await expect(reader.getByRole('heading', { level: 1, name: 'Communauté' })).toBeVisible();
  await expect(reader.getByText(title)).toHaveCount(0);
});
