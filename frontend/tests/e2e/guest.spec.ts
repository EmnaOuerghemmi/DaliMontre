import { expect, test } from '@playwright/test';
import { fillAddress, uniqueEmail } from './helpers';

test('un visiteur filtre, remplit son panier, commande et suit sa commande', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Montres' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Montres' })).toBeVisible();

  // Filtres : adresse synchronisée, résultats filtrés, réinitialisation.
  const filters = page.getByRole('complementary', { name: 'Filtres' });
  await filters.getByText('Nord 34').click();
  await expect(page).toHaveURL(/marque=nord-34/);
  await filters.getByLabel('Prix maximum').fill('500');
  await filters.getByRole('button', { name: 'Appliquer le prix' }).click();
  await expect(page).toHaveURL(/prixMax=500/);
  const names = page.getByTestId('product-card').getByRole('heading');
  await expect(names.first()).toContainText('Nord 34');
  for (const name of await names.allTextContents()) expect(name).toContain('Nord 34');
  await page.getByLabel('Trier par').click();
  await page.getByRole('option', { name: 'Prix croissant' }).click();
  await expect(page).toHaveURL(/tri=price_asc/);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Retirer le filtre Nord 34' })).toBeVisible();
  await page.getByRole('button', { name: 'Tout réinitialiser' }).click();
  await expect(page).not.toHaveURL(/marque/);

  // Recherche puis fiche produit.
  await page.getByRole('button', { name: 'Rechercher' }).click();
  await page.getByLabel('Rechercher un produit').fill('jonc');
  await page.keyboard.press('Enter');
  await page.getByRole('link', { name: 'Jonc Dentelle' }).click();
  await expect(page.getByTestId('stock')).toContainText('En stock');
  await page.getByRole('button', { name: 'Augmenter la quantité' }).click();
  await page.getByRole('button', { name: 'Ajouter au panier', exact: true }).click();

  // Tiroir : totaux, persistance après rechargement, modification de quantité.
  const drawer = page.getByRole('dialog', { name: 'Votre panier' });
  await expect(drawer.getByTestId('total')).toHaveText(/178,000/);
  await page.reload();
  await expect(page.getByTestId('cart-button')).toHaveAccessibleName('Panier, 2 articles');
  await page.getByTestId('cart-button').click();
  await drawer.getByRole('button', { name: 'Diminuer la quantité' }).click();
  await expect(drawer.getByTestId('total')).toHaveText(/93,000/);
  await drawer.getByRole('link', { name: 'Passer la commande' }).click();

  // Commande : la saisie est vérifiée avant l'envoi.
  await expect(page.getByRole('heading', { level: 1, name: 'Passer la commande' })).toBeVisible();
  await page.getByRole('button', { name: 'Confirmer la commande' }).click();
  await expect(page.getByText('Acceptez les conditions de vente pour commander.')).toBeVisible();
  await expect(page.getByText('Choisissez un gouvernorat.')).toBeVisible();
  const email = uniqueEmail('invite');
  await fillAddress(page, { email });
  await page.getByLabel(/J’accepte les/).check();
  await page.getByRole('button', { name: 'Confirmer la commande' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Merci Amira' })).toBeVisible();
  const number = await page.getByTestId('order-number').innerText();
  await expect(page.getByTestId('cart-button')).toHaveAccessibleName('Panier, 0 article');

  await page.getByRole('link', { name: 'Suivre ma commande' }).click();
  await page.getByLabel('Numéro de commande').fill(number);
  await page.getByLabel(/Email utilisé/).fill('autre@exemple.test');
  await page.getByRole('button', { name: 'Afficher la commande' }).click();
  await expect(page.getByText(/Aucune commande|introuvable/i).first()).toBeVisible();
  await page.getByLabel(/Email utilisé/).fill(email);
  await page.getByRole('button', { name: 'Afficher la commande' }).click();
  await expect(page.getByRole('heading', { name: `Commande ${number}` })).toBeVisible();
  await expect(page.getByTestId('total')).toHaveText(/93,000/);
});

test('un produit épuisé ne peut pas être ajouté au panier', async ({ page }) => {
  await page.goto('/produits/nord-34-relief');
  await expect(page.getByTestId('stock')).toHaveText('Épuisé');
  await expect(page.getByRole('button', { name: 'Épuisé' })).toBeDisabled();
});
