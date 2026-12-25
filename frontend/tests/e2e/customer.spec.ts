import { expect, test } from '@playwright/test';
import { adminPage, call, customerPage, fillAddress, PASSWORD, placeOrder, uniqueEmail } from './helpers';

test('inscription, fusion du panier, favoris, commande et carnet d’adresses', async ({ page }) => {
  await page.goto('/produits/creoles-torsade');
  await page.getByRole('button', { name: 'Ajouter au panier', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Votre panier' })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.goto('/compte/commandes');
  await expect(page).toHaveURL(/\/connexion\?suite=/);
  await page.getByRole('link', { name: 'Créer un compte' }).click();
  await page.getByLabel('Prénom').fill('Yasmine');
  await page.getByLabel('Nom', { exact: true }).fill('Gharbi');
  const email = uniqueEmail('yasmine');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mot de passe', { exact: true }).fill('court');
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page.getByText('Au moins 8 caractères.')).toBeVisible();
  await page.getByLabel('Mot de passe', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page).toHaveURL(/\/compte\/commandes$/);
  await expect(page.getByRole('heading', { name: 'Aucune commande' })).toBeVisible();
  // Le panier du visiteur suit le compte.
  await expect(page.getByTestId('cart-button')).toHaveAccessibleName('Panier, 1 article');

  await page.goto('/produits/collier-goutte');
  await page.getByRole('button', { name: 'Ajouter aux favoris', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Dans vos favoris' })).toBeVisible();
  await page.goto('/compte/favoris');
  await expect(page.getByRole('link', { name: 'Collier Goutte', exact: true })).toBeVisible();

  await page.goto('/commande');
  await fillAddress(page, { firstName: 'Yasmine' });
  await expect(page.getByLabel(/Enregistrer cette adresse/)).toBeChecked();
  await page.getByLabel(/J’accepte les/).check();
  await page.getByRole('button', { name: 'Confirmer la commande' }).click();
  await page.getByRole('link', { name: 'Suivre ma commande' }).click();
  await expect(page.getByText('En attente')).toBeVisible();
  await page.goto('/compte/adresses');
  await expect(page.getByText('12 rue de la Montre')).toBeVisible();

  // Déconnexion puis reconnexion : le compte et son contenu sont bien en base.
  await page.getByTestId('account-menu').click();
  await page.getByRole('menuitem', { name: 'Me déconnecter' }).click();
  await expect(page.getByRole('link', { name: 'Se connecter' })).toBeVisible();
  await page.goto('/connexion?suite=/compte/commandes');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mot de passe', { exact: true }).fill('mauvais2026');
  await page.getByRole('button', { name: 'Me connecter' }).click();
  await expect(page.getByText(/incorrect/i)).toBeVisible();
  await page.getByLabel('Mot de passe', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Me connecter' }).click();
  await expect(page.getByTestId('order-row')).toHaveCount(1);
});

test('l’administrateur traite la commande, le client est notifié en direct puis donne son avis', async ({ browser }) => {
  const { page, email } = await customerPage(browser, 'Amira');
  const slug = 'sautoir-croissant';
  await page.goto(`/produits/${slug}`);
  await expect(page.getByText('Vous pourrez donner votre avis dès que')).toBeVisible();
  const order = await placeOrder(page, slug, email);
  await page.goto(`/compte/commandes/${order.number}`);
  await expect(page.getByText('En attente')).toBeVisible();

  const admin = await adminPage(browser);
  await admin.goto(`/admin/commandes?q=${order.number}`);
  await admin.getByRole('link', { name: order.number }).click();
  const advance = async (button: string, done: string) => {
    await admin.getByRole('button', { name: button }).click();
    await admin.getByRole('alertdialog').getByRole('button', { name: button }).click();
    await expect(admin.getByText(done, { exact: true })).toBeVisible();
  };
  await advance('Confirmer la commande', 'Commande confirmée');
  // Sans recharger la page du client : le flux en direct met à jour le compteur et l'étape.
  await expect(page.getByRole('button', { name: /Notifications, \d+ non lues/ })).toBeVisible();
  await expect(page.getByText('Confirmée', { exact: true })).toBeVisible();
  await advance('Passer en préparation', 'Commande en préparation');
  await advance('Marquer comme expédiée', 'Commande expédiée');
  await advance('Marquer comme livrée', 'Commande livrée');
  await expect(admin.getByRole('button', { name: 'Annuler la commande' })).toHaveCount(0);
  await expect(page.getByText('Livrée', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: /Notifications/ }).click();
  await page.getByRole('button', { name: 'Tout marquer comme lu' }).click();
  await expect(page.getByRole('button', { name: 'Notifications', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.goto(`/produits/${slug}`);
  await page.getByRole('radio', { name: '4 sur 5' }).click();
  await page.getByLabel('Commentaire').fill('Belle chaîne, conforme à la photo.');
  await page.getByRole('button', { name: 'Publier l’avis' }).click();
  await expect(page.getByRole('heading', { name: 'Votre avis' })).toBeVisible();
  await expect(page.getByText('1 avis')).toBeVisible();
  await page.getByRole('button', { name: 'Modifier' }).click();
  await page.getByRole('radio', { name: '5 sur 5' }).click();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Avis modifié')).toBeVisible();

  // Le tableau de bord reflète la vente.
  await admin.goto('/admin');
  await expect(admin.getByText('Produits les plus vendus')).toBeVisible();
  await expect(admin.getByRole('link', { name: 'Sautoir Croissant' })).toBeVisible();
});

test('une annulation remet l’article en stock et montre le motif au client', async ({ browser }) => {
  const { page, email } = await customerPage(browser, 'Sami');
  const stock = async () => (await call<{ stock: number }>(page.request, 'GET', '/products/carthel-gousset')).stock;
  const before = await stock();
  const order = await placeOrder(page, 'carthel-gousset', email);
  expect(await stock()).toBe(before - 1);
  const admin = await adminPage(browser);
  await admin.goto(`/admin/commandes/${order.id}`);
  await admin.getByRole('button', { name: 'Annuler la commande' }).click();
  await admin.getByLabel(/Motif/).fill('Client injoignable');
  await admin.getByRole('alertdialog').getByRole('button', { name: 'Annuler la commande' }).click();
  await expect(admin.getByText('Commande annulée', { exact: true })).toBeVisible();
  expect(await stock()).toBe(before);
  await page.goto(`/compte/commandes/${order.number}`);
  await expect(page.getByText('Motif : Client injoignable')).toBeVisible();
});
