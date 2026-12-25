import { expect, test } from '@playwright/test';
import { ADMIN, adminPage, customerPage, imageLoads, PASSWORD } from './helpers';

test('connexion au back-office, création, modification et suppression d’un produit', async ({ page }) => {
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/connexion/);
  await page.getByLabel('Email', { exact: true }).fill(ADMIN.email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(ADMIN.password);
  await page.getByRole('button', { name: 'Me connecter' }).click();
  await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();

  await page.getByRole('link', { name: 'Catégories' }).click();
  await page.getByRole('button', { name: 'Nouvelle catégorie' }).first().click();
  await page.getByLabel('Nom').fill('Coffrets');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByTestId('admin-row').filter({ hasText: 'Coffrets' })).toBeVisible();

  const photo = await page.screenshot();
  await page.goto('/admin/produits/nouveau');
  await page.getByRole('button', { name: 'Créer le produit' }).click();
  await expect(page.getByText('Choisissez une catégorie.')).toBeVisible();
  await page.getByLabel('Nom').fill('Coffret Médina');
  await page.getByLabel('Description').fill('Une montre et son second bracelet.');
  await page.getByTestId('image-input').setInputFiles({ name: 'coffret.png', mimeType: 'image/png', buffer: photo });
  await expect(page.getByText('Principale')).toBeVisible();
  await page.getByLabel('Prix (DT)').fill('320,500');
  await page.getByLabel(/Prix promotionnel/).fill('400');
  await page.getByLabel('Référence').fill('COF-1');
  await page.getByLabel('Catégorie').click();
  await page.getByRole('option', { name: 'Coffrets' }).click();
  await page.getByLabel('Marque').click();
  await page.getByRole('option', { name: 'Carthel' }).click();
  await page.getByLabel('Publié dans la boutique').click();
  await page.getByRole('button', { name: 'Ajouter une variante' }).click();
  const variant = page.getByRole('listitem').filter({ hasText: 'Supplément' });
  await variant.getByLabel('Nom').fill('Cuir noir');
  await variant.getByLabel('Référence').fill('COF-1-N');
  await variant.getByLabel('Stock').fill('3');
  await variant.getByLabel('Supplément (DT)').fill('10');
  await page.getByRole('button', { name: 'Créer le produit' }).click();
  await expect(page.getByText('Le prix promotionnel doit être inférieur au prix.')).toBeVisible();
  await page.getByLabel(/Prix promotionnel/).fill('300');
  await page.getByRole('button', { name: 'Créer le produit' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Coffret Médina' })).toBeVisible();

  // Visible dans la boutique, avec son image et le supplément de la variante.
  await page.goto('/produits/coffret-medina');
  await expect(page.getByText('310,000')).toBeVisible();
  await expect(page.getByText('Plus que 3 en stock')).toBeVisible();
  await imageLoads(page, 'button[aria-label="Agrandir la photo"] img');

  await page.goto('/admin/produits?q=COF-1');
  await page.getByRole('link', { name: 'Coffret Médina', exact: true }).click();
  await page.getByLabel('Prix (DT)').fill('350');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Produit enregistré')).toBeVisible();

  // Retrait de la publication, puis suppression.
  await page.goto('/admin/produits?q=COF-1');
  await page.getByRole('switch', { name: 'Publier Coffret Médina' }).click();
  await expect(page.getByText('Produit retiré de la boutique')).toBeVisible();
  expect((await page.request.get('/api/v1/products/coffret-medina')).status()).toBe(404);
  await page.getByRole('button', { name: 'Supprimer Coffret Médina' }).click();
  await page.getByRole('button', { name: 'Supprimer le produit' }).click();
  await expect(page.getByText('Aucun produit ne correspond')).toBeVisible();
});

test('les paramètres enregistrés se retrouvent dans la boutique', async ({ browser }) => {
  const page = await adminPage(browser);
  await page.goto('/admin/parametres');
  await page.getByLabel('Téléphone').fill('71 234 567');
  await page.getByRole('button', { name: 'Enregistrer les paramètres' }).click();
  await expect(page.getByText('Paramètres enregistrés')).toBeVisible();
  await page.goto('/contact');
  await expect(page.getByRole('main').getByText('71 234 567')).toBeVisible();
  await page.goto('/admin/emails');
  await expect(page.getByText('Aucun email ne part pour le moment')).toBeVisible();
});

test('un client n’accède ni aux écrans ni aux données du back-office', async ({ browser }) => {
  const { page, email } = await customerPage(browser, 'Karim');
  await page.goto('/admin/commandes');
  await expect(page).toHaveURL(/\/admin\/connexion/);
  await expect(page.getByText('n’a pas accès au back-office')).toBeVisible();
  for (const path of ['dashboard', 'orders', 'customers', 'products', 'settings', 'emails']) {
    expect((await page.request.get(`/api/v1/admin/${path}`)).status(), path).toBe(403);
  }
  // Un rôle ajouté à l'inscription est ignoré ou refusé.
  const other = await (await browser.newContext()).request.post('/api/v1/auth/register', { headers: { Origin: 'http://localhost:3100' }, data: { firstName: 'Pirate', lastName: 'Test', email: `x${email}`, password: PASSWORD, role: 'ADMIN' } });
  if (other.ok()) expect((await other.json()).user.role).toBe('CUSTOMER');
});
