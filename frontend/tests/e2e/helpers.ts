import { type APIRequestContext, type Browser, expect, type Page } from '@playwright/test';

export const ADMIN = { email: 'admin-e2e@boutique.test', password: 'Reserve-aux-tests-2026' };
export const PASSWORD = 'motdepasse2026';
const ORIGIN = { Origin: 'http://localhost:3100' };

let sequence = 0;
export const uniqueEmail = (name: string) => `${name}-${Date.now().toString(36)}-${sequence++}-${process.pid}@exemple.test`;

/** Appel direct à l'API avec la session de la page. */
export async function call<T = unknown>(request: APIRequestContext, method: string, path: string, data?: unknown): Promise<T> {
  const response = await request.fetch(`/api/v1${path}`, { method, headers: ORIGIN, data });
  expect(response.ok(), `${method} ${path} : ${response.status()} ${response.ok() ? '' : await response.text()}`).toBe(true);
  return (response.status() === 204 ? undefined : await response.json()) as T;
}

export async function customerPage(browser: Browser, firstName: string) {
  const page = await (await browser.newContext()).newPage();
  const email = uniqueEmail(firstName.toLowerCase());
  await call(page.request, 'POST', '/auth/register', { firstName, lastName: 'Trabelsi', email, phone: '', password: PASSWORD });
  return { page, email };
}

export async function adminPage(browser: Browser) {
  const page = await (await browser.newContext()).newPage();
  await call(page.request, 'POST', '/auth/login', ADMIN);
  return page;
}

export async function fillAddress(page: Page, { firstName = 'Amira', email }: { firstName?: string; email?: string } = {}) {
  await page.getByLabel('Prénom').fill(firstName);
  await page.getByLabel('Nom', { exact: true }).fill('Trabelsi');
  await page.getByLabel('Téléphone').fill('20 123 456');
  await page.getByLabel('Adresse', { exact: true }).fill('12 rue de la Montre');
  await page.getByLabel('Gouvernorat').click();
  await page.getByRole('option', { name: 'Tunis', exact: true }).click();
  await page.getByLabel('Ville ou délégation').fill('La Marsa');
  await page.getByLabel(/Code postal/).fill('2070');
  if (email) await page.getByLabel('Email', { exact: true }).fill(email);
}

export interface OrderRef {
  id: string;
  number: string;
}
/** Commande passée par l'API, pour les scénarios où l'achat n'est pas le sujet. */
export async function placeOrder(page: Page, slug: string, email: string) {
  const product = await call<{ id: string; variants: { id: string }[] }>(page.request, 'GET', `/products/${slug}`);
  const cart = await call<{ total: string }>(page.request, 'POST', '/cart/items', { productId: product.id, variantId: product.variants[0]?.id ?? null, quantity: 1 });
  return call<OrderRef>(page.request, 'POST', '/orders', {
    firstName: 'Amira', lastName: 'Trabelsi', phone: '20123456', email, governorate: 'Tunis', city: 'La Marsa', postalCode: '2070', addressLine: '12 rue de la Montre',
    note: '', paymentMethod: 'CASH_ON_DELIVERY', acceptTerms: true, saveAddress: false, idempotencyKey: crypto.randomUUID(), expectedTotal: cart.total,
  });
}

/** Une image chargée a une largeur réelle ; une image cassée vaut 0. */
export const imageLoads = (page: Page, selector: string) =>
  expect.poll(() => page.locator(selector).first().evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth), { timeout: 15_000 }).toBeGreaterThan(0);
