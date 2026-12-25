import { expect, type Page, test } from '@playwright/test';
import { adminPage, call, customerPage, placeOrder } from './helpers';

const PUBLIC = ['/', '/catalogue', '/femme', '/homme', '/catalogue/montres', '/recherche?q=zzz', '/produits/bracelet-maillon', '/commande', '/suivi-commande', '/communaute', '/contact', '/connexion', '/inscription', '/mot-de-passe-oublie', '/reinitialisation', '/pages/livraison', '/pages/retours', '/pages/conditions-generales', '/pages/confidentialite', '/pages/mentions-legales'];
const ADMIN_PAGES = ['', '/commandes', '/clients', '/produits', '/produits/nouveau', '/categories', '/marques', '/avis', '/communaute', '/emails', '/parametres'].map((p) => `/admin${p}`);
const ACCOUNT = ['', '/commandes', '/favoris', '/adresses', '/profil'].map((p) => `/compte${p}`);
const SIZES = { 'petit mobile': { width: 320, height: 640 }, mobile: { width: 375, height: 812 }, tablette: { width: 768, height: 1024 }, 'petit ordinateur': { width: 1024, height: 768 }, ordinateur: { width: 1440, height: 900 } };

/** Éléments qui sortent de l'écran, et zones à faire défiler de côté : un tableau coupé cache des boutons. */
const layoutIssues = (page: Page) =>
  page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const issues: string[] = [];
    if (document.documentElement.scrollWidth > width) issues.push(`la page dépasse de ${document.documentElement.scrollWidth - width} px`);
    for (const el of document.body.querySelectorAll<HTMLElement>('*')) {
      const label = `${el.tagName.toLowerCase()} « ${(el.textContent ?? '').trim().slice(0, 40)} »`;
      const { left, right, width: w } = el.getBoundingClientRect();
      if (el.scrollWidth > el.clientWidth + 1 && ['auto', 'scroll'].includes(getComputedStyle(el).overflowX)) issues.push(`défile de côté : ${label}`);
      if (w > 1 && el.matches('a, button, input, textarea, [role=combobox]') && !el.closest('.sr-only, [aria-hidden=true]') && (right > width + 1 || left < -1)) issues.push(`hors de l'écran : ${label}`);
    }
    return issues;
  });

for (const [name, viewport] of Object.entries(SIZES)) {
  test(`chaque page s’affiche sans erreur ni débordement : ${name}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const admin = await adminPage(browser);
    const { page: customer, email } = await customerPage(browser, 'Ines');
    const order = await placeOrder(customer, 'ceinture-tanneur', email);
    const { items } = await call<{ items: { id: string }[] }>(admin.request, 'GET', '/admin/products');
    const errors: string[] = [];
    const visit = async (page: Page, paths: string[]) => {
      await page.setViewportSize(viewport);
      page.on('pageerror', (e) => errors.push(`${page.url()} ${e.message}`));
      page.on('console', (m) => m.type() === 'error' && errors.push(`${page.url()} ${m.text()}`));
      for (const path of paths) {
        const response = await page.goto(path);
        expect(response?.status(), path).toBe(200);
        await expect(page.locator('h1, h2').first(), path).toBeVisible();
        await expect(page.locator('[data-slot=skeleton], [aria-label=Chargement]'), path).toHaveCount(0);
        expect(await layoutIssues(page), path).toEqual([]);
      }
    };
    await visit(customer, [...PUBLIC.filter((p) => !['/connexion', '/inscription'].includes(p)), ...ACCOUNT, `/compte/commandes/${order.number}`]);
    await visit(admin, [...ADMIN_PAGES, `/admin/commandes/${order.id}`, `/admin/produits/${items[0]!.id}`]);
    await visit(await (await browser.newContext()).newPage(), ['/connexion', '/inscription', '/admin/connexion']);
    expect(errors).toEqual([]);
  });
}

test('une adresse inconnue renvoie une vraie page 404', async ({ page }) => {
  for (const path of ['/inconnue', '/produits/inconnu', '/catalogue/inconnue', '/pages/inconnue']) {
    expect((await page.goto(path))?.status(), path).toBe(404);
    await expect(page.getByRole('heading', { name: 'Cette page n’existe pas' })).toBeVisible();
  }
});

test('sur téléphone, les tableaux du back-office gardent toutes les informations et les actions', async ({ browser }) => {
  const page = await adminPage(browser);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/admin/produits');
  const card = page.getByTestId('admin-row').first();
  for (const label of ['Classement', 'Prix', 'Stock', 'Publié']) await expect(card.getByText(label, { exact: true })).toBeVisible();
  await expect(card.getByRole('switch')).toBeInViewport();
  await expect(card.getByRole('link', { name: /^Modifier/ })).toBeInViewport();
  await expect(card.getByRole('button', { name: /^Supprimer/ })).toBeInViewport();
});

test('en paysage, le panier laisse voir ses articles', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await page.goto('/produits/collier-goutte');
  await page.getByRole('button', { name: 'Ajouter au panier', exact: true }).click();
  await expect(page.getByTestId('cart-items').getByRole('link', { name: 'Collier Goutte' })).toBeInViewport();
});
