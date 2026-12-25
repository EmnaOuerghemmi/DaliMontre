import { randomUUID } from 'node:crypto';
import { type Agent, Harness } from './harness';

const h = new Harness();
let admin: Agent;
beforeAll(() => h.start());
afterAll(() => h.stop());
beforeEach(async () => {
  await h.reset();
  admin = (await h.login('ADMIN')).agent;
});

const list = async (query: string) => (await h.agent().get(`/api/v1/products?${query}`).expect(200)).body;
const names = async (query: string) => (await list(query)).items.map((p: { name: string }) => p.name);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

async function refs() {
  const category = (await admin.post('/api/v1/admin/categories').send({ name: 'Montres' }).expect(201)).body;
  const brand = (await admin.post('/api/v1/admin/brands').send({ name: 'Atelier' }).expect(201)).body;
  return { categoryId: category.id as string, brandId: brand.id as string };
}
const body = (r: { categoryId: string; brandId: string }, extra: object = {}) => ({
  name: 'Montre Été', description: 'Texte', sku: 'mt-1', gender: 'WOMEN', price: '199.900', salePrice: null, stock: 5,
  isPublished: false, specs: [{ label: 'Boîtier', value: '36 mm' }], images: [], variants: [], ...r, ...extra,
});

describe('catalogue public', () => {
  it('filtre, trie et pagine en base', async () => {
    const a = await h.product({ name: 'Alpha', price: 100, soldCount: 5, gender: 'WOMEN' });
    await h.product({ name: 'Bravo', price: 300, salePrice: 150, stock: 0, ratingAverage: 4.5, gender: 'MEN', categoryId: a.categoryId });
    await h.product({ name: 'Charlie', price: 200, ratingAverage: 3, soldCount: 9, brandId: a.brandId });
    await h.product({ name: 'Brouillon', isPublished: false });

    expect(await names('sort=price_asc')).toEqual(['Alpha', 'Bravo', 'Charlie']);
    expect(await names('sort=price_desc')).toEqual(['Charlie', 'Bravo', 'Alpha']);
    expect(await names('sort=popular')).toEqual(['Charlie', 'Alpha', 'Bravo']);
    expect(await names('sort=newest')).toEqual(['Charlie', 'Bravo', 'Alpha']);
    expect(await names('q=brav')).toEqual(['Bravo']);
    expect(await names('q=%25')).toEqual([]);
    expect(await names('minPrice=120&maxPrice=180')).toEqual(['Bravo']);
    expect(await names('onSale=true')).toEqual(['Bravo']);
    expect((await names('inStock=true')).sort()).toEqual(['Alpha', 'Charlie']);
    expect(await names('minRating=4')).toEqual(['Bravo']);
    expect((await names('gender=WOMEN')).sort()).toEqual(['Alpha', 'Charlie']);
    const category = await h.prisma.category.findUniqueOrThrow({ where: { id: a.categoryId } });
    expect((await names(`category=${category.slug}`)).sort()).toEqual(['Alpha', 'Bravo']);
    const brand = await h.prisma.brand.findUniqueOrThrow({ where: { id: a.brandId } });
    expect((await names(`brand=${brand.slug}`)).sort()).toEqual(['Alpha', 'Charlie']);

    const page2 = await list('limit=2&page=2&sort=price_asc');
    expect(page2.meta).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });
    expect(page2.items).toHaveLength(1);
    await h.agent().get('/api/v1/products?limit=5000').expect(400);
  });

  it('masque les brouillons et les produits d’une catégorie désactivée', async () => {
    const p = await h.product();
    await h.agent().get(`/api/v1/products/${p.slug}`).expect(200);
    await h.prisma.category.update({ where: { id: p.categoryId }, data: { isActive: false } });
    await h.agent().get(`/api/v1/products/${p.slug}`).expect(404);
    expect(await names('')).toEqual([]);
  });
});

describe('gestion des produits', () => {
  it('crée, publie, modifie puis supprime un produit avec image et variantes', async () => {
    const r = await refs();
    const image = (await admin.post('/api/v1/uploads').attach('file', PNG, 'photo.png').expect(201)).body;
    const variants = [
      { name: 'Noir', colorHex: '#000000', sku: 'MT-1-N', priceDelta: 0, stock: 2, isActive: true },
      { name: 'Or', colorHex: '#C9A24B', sku: 'MT-1-O', priceDelta: '20.500', stock: 3, isActive: true },
    ];
    const created = (await admin.post('/api/v1/admin/products').send(body(r, { images: [{ publicId: image.publicId }], variants })).expect(201)).body;
    expect(created).toMatchObject({ slug: 'montre-ete', sku: 'MT-1', stock: 5, price: '199.900', isPublished: false });
    await h.agent().get('/api/v1/products/montre-ete').expect(404);
    await admin.patch(`/api/v1/admin/products/${created.id}/publication`).send({ isPublished: true }).expect(200);

    const updated = (
      await admin.put(`/api/v1/admin/products/${created.id}`)
        .send(body(r, { isPublished: true, salePrice: '150', images: [{ id: created.images[0].id }], variants: [{ ...variants[1], id: created.variants[1].id, stock: 7 }] }))
        .expect(200)
    ).body;
    expect(updated).toMatchObject({ stock: 7, effectivePrice: '150.000' });
    const pub = (await h.agent().get('/api/v1/products/montre-ete').expect(200)).body;
    expect(pub.variants).toEqual([expect.objectContaining({ name: 'Or', effectivePrice: '170.500', price: '220.400', stock: 7 })]);
    expect(pub.images[0].url).toBe(image.url);

    await admin.delete(`/api/v1/admin/products/${created.id}`).expect(204);
    expect(await h.prisma.upload.count()).toBe(0);
  });

  it('refuse les données incohérentes', async () => {
    const r = await refs();
    const post = (extra: object) => admin.post('/api/v1/admin/products').send(body(r, extra));
    await post({ salePrice: '250' }).expect(400);
    await post({ isPublished: true }).expect(400);
    await post({ stock: -1 }).expect(400);
    await post({ images: [{ publicId: 'inconnue' }] }).expect(400);
    await post({}).expect(201);
    expect((await post({}).expect(409)).body.code).toBe('SKU_TAKEN');
    expect((await post({ sku: 'MT-2', categoryId: randomUUID() }).expect(404)).body.code).toBe('NOT_FOUND');
    expect((await post({ sku: 'MT-3' }).expect(201)).body.slug).toBe('montre-ete-2');
  });

  it('refuse un fichier qui n’est pas une image', async () => {
    await admin.post('/api/v1/uploads').attach('file', Buffer.from('<script>alert(1)</script>'), 'photo.png').expect(400);
    await h.agent().post('/api/v1/uploads').attach('file', PNG, 'photo.png').expect(401);
  });
});

describe('catégories et marques', () => {
  it('bloque la suppression d’un élément utilisé, sauf réaffectation', async () => {
    const p = await h.product();
    const target = (await admin.post('/api/v1/admin/categories').send({ name: 'Autre' }).expect(201)).body;
    const res = await admin.delete(`/api/v1/admin/categories/${p.categoryId}`).expect(409);
    expect(res.body).toMatchObject({ code: 'STILL_IN_USE', details: { productCount: 1 } });
    await admin.delete(`/api/v1/admin/categories/${p.categoryId}?reassignTo=${target.id}`).expect(204);
    expect((await h.prisma.product.findUniqueOrThrow({ where: { id: p.id } })).categoryId).toBe(target.id);
    await admin.delete(`/api/v1/admin/brands/${p.brandId}`).expect(409);
  });

  it('refuse un nom en double sans tenir compte des majuscules et garde le slug stable', async () => {
    const c = (await admin.post('/api/v1/admin/categories').send({ name: 'Bracelets' }).expect(201)).body;
    await admin.post('/api/v1/admin/categories').send({ name: 'BRACELETS' }).expect(409);
    const u = (await admin.put(`/api/v1/admin/categories/${c.id}`).send({ name: 'Bracelets cuir' }).expect(200)).body;
    expect(u.slug).toBe('bracelets');
  });
});
