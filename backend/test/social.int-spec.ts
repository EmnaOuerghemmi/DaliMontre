import { type Agent, Harness } from './harness';

const h = new Harness();
beforeAll(() => h.start());
afterAll(() => h.stop());
beforeEach(() => h.reset());

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

describe('avis', () => {
  it('exige une commande livrée, limite à un avis et calcule la moyenne', async () => {
    const p = await h.product();
    const url = `/api/v1/products/${p.slug}/reviews`;
    const [a, b, admin] = [await h.login(), await h.login(), await h.login('ADMIN')];
    const review = { rating: 5, comment: 'Très belle montre' };

    const order = await h.order(a.agent, p.id);
    await h.agent().post(url).send(review).expect(401);
    await a.agent.post(url).send(review).expect(403);
    await h.advance(admin.agent, order.id, 'CONFIRMED', 'PROCESSING', 'SHIPPED');
    await a.agent.post(url).send(review).expect(403);
    await h.advance(admin.agent, order.id, 'DELIVERED');
    expect((await a.agent.get(`${url}/mine`)).body).toEqual({ review: null, canReview: true });
    await a.agent.post(url).send({ rating: 6, comment: 'Trop' }).expect(400);
    const mine = (await a.agent.post(url).send(review).expect(201)).body.review;
    await a.agent.post(url).send(review).expect(409);
    await b.agent.post(url).send(review).expect(403);

    const second = await h.order(b.agent, p.id);
    await h.advance(admin.agent, second.id, 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED');
    const other = (await b.agent.post(url).send({ rating: 2, comment: 'Moyen' }).expect(201)).body.review;
    expect((await h.agent().get(`/api/v1/products/${p.slug}`)).body).toMatchObject({ ratingAverage: 3.5, ratingCount: 2 });
    const worst = (await h.agent().get(`${url}?sort=worst`)).body;
    expect(worst.items.map((r: { rating: number }) => r.rating)).toEqual([2, 5]);
    expect(worst.items[0].author).toMatch(/^Prénom\d+ N\.$/);

    await b.agent.put(`/api/v1/reviews/${mine.id}`).send({ rating: 1, comment: 'Piraté' }).expect(403);
    await b.agent.delete(`/api/v1/reviews/${mine.id}`).expect(403);
    await a.agent.put(`/api/v1/reviews/${mine.id}`).send({ rating: 4, comment: 'Belle montre' }).expect(204);
    await admin.agent.patch(`/api/v1/admin/reviews/${other.id}`).send({ isHidden: true }).expect(204);
    expect((await h.agent().get(`/api/v1/products/${p.slug}`)).body).toMatchObject({ ratingAverage: 4, ratingCount: 1 });
    expect((await admin.agent.get(`/api/v1/admin/reviews?rating=2&productId=${p.id}`)).body.meta.total).toBe(1);
    await a.agent.delete(`/api/v1/reviews/${mine.id}`).expect(204);
    expect((await h.agent().get(`/api/v1/products/${p.slug}`)).body).toMatchObject({ ratingAverage: 0, ratingCount: 0 });
  });
});

describe('favoris et adresses', () => {
  it('sont propres à chaque compte', async () => {
    const p = await h.product();
    const [a, b] = [await h.login(), await h.login()];
    await a.agent.put(`/api/v1/wishlist/${p.id}`).expect(204);
    await a.agent.put(`/api/v1/wishlist/${p.id}`).expect(204);
    expect((await a.agent.get('/api/v1/wishlist')).body).toHaveLength(1);
    expect((await b.agent.get('/api/v1/wishlist')).body).toHaveLength(0);
    await a.agent.delete(`/api/v1/wishlist/${p.id}`).expect(204);

    const address = { firstName: 'A', lastName: 'B', phone: '20123456', line: '1 rue de Tunis', governorate: 'Sousse', city: 'Sousse', postalCode: '' };
    const { id } = (await a.agent.post('/api/v1/me/addresses').send(address).expect(201)).body;
    await b.agent.put(`/api/v1/me/addresses/${id}`).send(address).expect(404);
    await b.agent.delete(`/api/v1/me/addresses/${id}`).expect(404);
    await a.agent.delete(`/api/v1/me/addresses/${id}`).expect(204);
  });
});

describe('communauté', () => {
  const create = async (agent: Agent, extra: object = {}) =>
    (await agent.post('/api/v1/community/posts').send({ title: 'Ma montre', content: 'Portée tous les jours', ...extra }).expect(201)).body;

  it('publie, commente et aime, en protégeant les contenus des autres', async () => {
    const [a, b, admin] = [await h.login(), await h.login(), await h.login('ADMIN')];
    const image = (await a.agent.post('/api/v1/uploads').attach('file', PNG, 'x.png').expect(201)).body;
    // On ne peut pas s'approprier l'image envoyée par un autre membre.
    await b.agent.post('/api/v1/community/posts').send({ title: 'Vol', content: 'Image volée', imagePublicIds: [image.publicId] }).expect(400);
    const post = await create(a.agent, { imagePublicIds: [image.publicId] });
    expect(post).toMatchObject({ isMine: true, images: [image], likeCount: 0 });
    await h.agent().post('/api/v1/community/posts').send({ title: 'Test', content: 'Anonyme' }).expect(401);

    const edit = { title: 'Modifié', content: 'Nouveau texte', imagePublicIds: [] };
    await b.agent.put(`/api/v1/community/posts/${post.id}`).send(edit).expect(403);
    await b.agent.delete(`/api/v1/community/posts/${post.id}`).expect(403);
    await admin.agent.put(`/api/v1/community/posts/${post.id}`).send(edit).expect(403);
    expect((await a.agent.put(`/api/v1/community/posts/${post.id}`).send(edit).expect(200)).body).toMatchObject({ title: 'Modifié', images: [] });

    await b.agent.put(`/api/v1/community/posts/${post.id}/like`).expect(200);
    expect((await b.agent.put(`/api/v1/community/posts/${post.id}/like`).expect(200)).body).toEqual({ liked: true, likeCount: 1 });
    const { id: commentId } = (await b.agent.post(`/api/v1/community/posts/${post.id}/comments`).send({ content: 'Superbe' }).expect(201)).body;
    await a.agent.delete(`/api/v1/community/comments/${commentId}`).expect(403);
    const listed = (await b.agent.get('/api/v1/community/posts')).body;
    expect(listed.items[0]).toMatchObject({ likedByMe: true, commentCount: 1, isMine: false });
    expect(JSON.stringify(listed)).not.toContain('@');
    expect((await h.agent().get(`/api/v1/community/authors/${a.user.id}`)).body).toMatchObject({ postCount: 1 });

    await admin.agent.patch(`/api/v1/admin/community/comments/${commentId}`).send({ isHidden: true }).expect(204);
    expect((await h.agent().get(`/api/v1/community/posts/${post.id}/comments`)).body.meta.total).toBe(0);
    await a.agent.delete(`/api/v1/community/posts/${post.id}`).expect(204);
  });

  it('signale puis modère une publication', async () => {
    const [a, b, c, admin] = [await h.login(), await h.login(), await h.login(), await h.login('ADMIN')];
    const post = await create(a.agent);
    const report = (agent: Agent) => agent.post(`/api/v1/community/posts/${post.id}/report`).send({ reason: 'SPAM' });
    await report(a.agent).expect(409);
    await report(b.agent).expect(204);
    await report(b.agent).expect(409);
    await report(c.agent).expect(204);
    await h.until(async () => (await h.prisma.notification.count({ where: { userId: admin.user.id } })) === 2);

    const pending = (await admin.agent.get('/api/v1/admin/community/reports?status=PENDING')).body.items;
    expect(pending).toHaveLength(2);
    await admin.agent.post(`/api/v1/admin/community/reports/${pending[0].id}/handle`).send({ action: 'HIDE' }).expect(204);
    await admin.agent.post(`/api/v1/admin/community/reports/${pending[1].id}/handle`).send({ action: 'DISMISS' }).expect(409);
    await b.agent.get(`/api/v1/community/posts/${post.id}`).expect(404);
    expect((await a.agent.get(`/api/v1/community/posts/${post.id}`).expect(200)).body.isHidden).toBe(true);
    await admin.agent.patch(`/api/v1/admin/community/posts/${post.id}`).send({ isHidden: false }).expect(204);
    await b.agent.get(`/api/v1/community/posts/${post.id}`).expect(200);
    await admin.agent.delete(`/api/v1/admin/community/posts/${post.id}`).expect(204);
  });
});

describe('paramètres et newsletter', () => {
  it('applique les frais de livraison et ne publie pas les réglages internes', async () => {
    const admin = await h.login('ADMIN');
    const current = (await admin.agent.get('/api/v1/admin/settings').expect(200)).body;
    const next = { ...current, shippingFee: '7.500', freeShippingThreshold: '200', adminAlertEmail: 'alerte@exemple.tn' };
    await admin.agent.put('/api/v1/admin/settings').send(next).expect(200);
    const pub = (await h.agent().get('/api/v1/settings').expect(200)).body;
    expect(pub).toMatchObject({ shippingFee: '7.500', freeShippingThreshold: '200.000' });
    expect(JSON.stringify(pub)).not.toContain('alerte@');

    const p = await h.product({ price: 100 });
    const agent = h.agent();
    expect((await agent.post('/api/v1/cart/items').send({ productId: p.id })).body.total).toBe('107.500');
    expect((await agent.post('/api/v1/cart/items').send({ productId: p.id })).body.total).toBe('200.000');
    await admin.agent.put('/api/v1/admin/settings').send({ ...next, instagramUrl: 'javascript:alert(1)' }).expect(400);
  });

  it('inscrit une adresse une seule fois', async () => {
    for (let i = 0; i < 2; i++) await h.agent().post('/api/v1/newsletter').send({ email: 'a@exemple.tn' }).expect(204);
    const { agent } = await h.login('ADMIN');
    const list = (await agent.get('/api/v1/admin/newsletter')).body;
    expect(list.meta.total).toBe(1);
    await agent.delete(`/api/v1/admin/newsletter/${list.items[0].id}`).expect(204);
  });
});
