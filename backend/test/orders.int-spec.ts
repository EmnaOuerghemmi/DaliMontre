import { randomUUID } from 'node:crypto';
import { OrderEventsListener } from '../src/modules/notifications/order-events.listener';
import { EmailsService } from '../src/modules/emails/emails.service';
import { type Agent, Harness, PASSWORD } from './harness';

const h = new Harness();
beforeAll(() => h.start());
afterAll(() => h.stop());
beforeEach(() => h.reset());

const stockOf = async (id: string) => (await h.prisma.product.findUniqueOrThrow({ where: { id } })).stock;
const add = (agent: Agent, productId: string, quantity = 1, variantId?: string) => agent.post('/api/v1/cart/items').send({ productId, quantity, variantId });

describe('panier', () => {
  it('conserve le panier d’un visiteur puis le fusionne à la connexion', async () => {
    const p = await h.product({ price: 50 });
    const { agent: known, email } = await h.login();
    await add(known, p.id, 1).expect(200);

    const guest = h.agent();
    await add(guest, p.id, 2).expect(200);
    expect((await guest.get('/api/v1/cart')).body).toMatchObject({ count: 2, subtotal: '100.000', shippingFee: '8.000', total: '108.000' });
    await guest.post('/api/v1/auth/login').send({ email, password: PASSWORD }).expect(200);
    expect((await guest.get('/api/v1/cart')).body.count).toBe(3);
    expect((await known.get('/api/v1/cart')).body.count).toBe(3);
    expect(await h.prisma.cart.count()).toBe(1);
  });

  it('contrôle le stock, la variante et le propriétaire de la ligne', async () => {
    const p = await h.product({ stock: 2 });
    const v = await h.product({}, [{ name: 'Noir', stock: 1 }]);
    const agent = h.agent();
    expect((await add(agent, p.id, 3).expect(409)).body).toMatchObject({ code: 'INSUFFICIENT_STOCK', details: { available: 2 } });
    expect((await add(agent, v.id).expect(409)).body.code).toBe('VARIANT_REQUIRED');
    const cart = (await add(agent, p.id, 2).expect(200)).body;
    await add(agent, p.id, 1).expect(409);
    const stranger = h.agent();
    await stranger.patch(`/api/v1/cart/items/${cart.items[0].id}`).send({ quantity: 1 }).expect(404);
    expect((await agent.patch(`/api/v1/cart/items/${cart.items[0].id}`).send({ quantity: 1 }).expect(200)).body.count).toBe(1);
    expect((await agent.delete(`/api/v1/cart/items/${cart.items[0].id}`).expect(200)).body.count).toBe(0);
  });
});

describe('création de commande', () => {
  it('calcule les prix côté serveur, fige les articles et retire le stock', async () => {
    const p = await h.product({ price: 200, salePrice: 150, name: 'Ancien nom' });
    const { agent } = await h.login();
    const cart = (await add(agent, p.id, 2)).body;
    const order = (await agent.post('/api/v1/orders').send(h.orderBody(cart.total, { total: '1.000', items: [], saveAddress: true })).expect(201)).body;
    expect(order).toMatchObject({ status: 'PENDING', subtotal: '300.000', shippingFee: '8.000', total: '308.000', phone: '+21620123456' });
    expect(await stockOf(p.id)).toBe(8);
    expect((await agent.get('/api/v1/cart')).body.count).toBe(0);
    expect((await agent.get('/api/v1/me/addresses')).body).toHaveLength(1);

    await h.prisma.product.update({ where: { id: p.id }, data: { name: 'Nouveau nom', price: 999, salePrice: null, effectivePrice: 999 } });
    const reread = (await agent.get(`/api/v1/me/orders/${order.number}`).expect(200)).body;
    expect(reread.items[0]).toMatchObject({ name: 'Ancien nom', sku: p.sku, unitPrice: '150.000', lineTotal: '300.000' });
  });

  it('refuse un total périmé sans rien enregistrer', async () => {
    const p = await h.product({ price: 100 });
    const agent = h.agent();
    const cart = (await add(agent, p.id)).body;
    await h.prisma.product.update({ where: { id: p.id }, data: { price: 120, effectivePrice: 120 } });
    const res = await agent.post('/api/v1/orders').send(h.orderBody(cart.total)).expect(409);
    expect(res.body).toMatchObject({ code: 'PRICE_CHANGED', details: { total: '128.000' } });
    expect(await h.prisma.order.count()).toBe(0);
    expect(await stockOf(p.id)).toBe(10);
  });

  it('ne vend jamais plus que le stock quand plusieurs clients commandent en même temps', async () => {
    const p = await h.product({ stock: 3 });
    const agents = await Promise.all(Array.from({ length: 8 }, async () => {
      const agent = h.agent();
      const cart = (await add(agent, p.id)).body;
      return { agent, total: cart.total as string };
    }));
    const results = await Promise.all(agents.map(({ agent, total }) => agent.post('/api/v1/orders').send(h.orderBody(total))));
    const outcomes = results.map((r) => (r.status === 201 ? 'vendu' : r.body.code)).sort();
    expect(outcomes).toEqual([...Array(5).fill('STOCK_CHANGED'), ...Array(3).fill('vendu')]);
    expect(await stockOf(p.id)).toBe(0);
  });

  it('n’interbloque pas deux commandes portant sur les mêmes produits en ordre inverse', async () => {
    const [a, b] = [await h.product(), await h.product()];
    const [x, y] = [h.agent(), h.agent()];
    await add(x, a.id); await add(y, b.id);
    const [tx, ty] = [(await add(x, b.id)).body.total, (await add(y, a.id)).body.total];
    const results = await Promise.all([x.post('/api/v1/orders').send(h.orderBody(tx)), y.post('/api/v1/orders').send(h.orderBody(ty))]);
    expect(results.map((r) => r.status)).toEqual([201, 201]);
  });

  it('ne crée qu’une commande sur un double clic', async () => {
    const p = await h.product();
    const agent = h.agent();
    const body = h.orderBody((await add(agent, p.id)).body.total);
    const results = await Promise.all([1, 2, 3].map(() => agent.post('/api/v1/orders').send(body)));
    expect(new Set(results.map((r) => r.body.number)).size).toBe(1);
    expect(await h.prisma.order.count()).toBe(1);
    expect(await stockOf(p.id)).toBe(9);
  });

  it('valide les coordonnées, les conditions et le panier', async () => {
    const agent = h.agent();
    await agent.post('/api/v1/orders').send(h.orderBody('8.000')).expect(409);
    const p = await h.product();
    const total = (await add(agent, p.id)).body.total;
    for (const bad of [{ governorate: 'Paris' }, { phone: '123' }, { acceptTerms: false }, { postalCode: 'abc' }, { paymentMethod: 'CARD' }]) {
      await agent.post('/api/v1/orders').send(h.orderBody(total, bad)).expect(400);
    }
    await h.prisma.product.update({ where: { id: p.id }, data: { isPublished: false } });
    expect((await agent.post('/api/v1/orders').send(h.orderBody(total)).expect(409)).body.code).toBe('STOCK_CHANGED');
  });

  it('tient à jour le stock des variantes et du produit', async () => {
    const p = await h.product({ price: 100 }, [{ name: 'Noir', stock: 3, priceDelta: 10 }, { name: 'Brun', stock: 4 }]);
    const black = await h.prisma.productVariant.findFirstOrThrow({ where: { productId: p.id, name: 'Noir' } });
    const { agent } = await h.login();
    const order = await h.order(agent, p.id, 2, black.id);
    expect(order.total).toBe('228.000');
    expect(await stockOf(p.id)).toBe(5);
    await h.advance((await h.login('ADMIN')).agent, order.id, 'CANCELLED');
    expect(await stockOf(p.id)).toBe(7);
    expect((await h.prisma.productVariant.findUniqueOrThrow({ where: { id: black.id } })).stock).toBe(3);
  });
});

describe('confidentialité', () => {
  it('ne montre une commande qu’à son propriétaire', async () => {
    const p = await h.product();
    const [a, b] = [await h.login(), await h.login()];
    const order = await h.order(a.agent, p.id);
    await b.agent.get(`/api/v1/me/orders/${order.number}`).expect(404);
    expect((await b.agent.get('/api/v1/me/orders')).body.items).toEqual([]);
    await a.agent.patch(`/api/v1/admin/orders/${order.id}/status`).send({ status: 'CONFIRMED' }).expect(403);
    await h.agent().post('/api/v1/orders/track').send({ number: order.number, email: 'autre@exemple.tn' }).expect(404);
    await h.agent().post('/api/v1/orders/track').send({ number: order.number.toLowerCase(), email: 'salma@exemple.tn' }).expect(200);
  });
});

describe('statuts, notifications et emails', () => {
  it('historise chaque étape, avec une notification et un email uniques', async () => {
    const p = await h.product();
    const [customer, admin] = [await h.login(), await h.login('ADMIN')];
    const order = await h.order(customer.agent, p.id);
    await h.advance(admin.agent, order.id, 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED');
    await h.settle();

    const detail = (await customer.agent.get(`/api/v1/me/orders/${order.number}`)).body;
    expect(detail.history.map((x: { status: string }) => x.status)).toEqual(['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED']);
    expect(h.mail.sent.map((m) => m.subject).sort()).toEqual(
      ['reçue', 'confirmée', 'en préparation', 'expédiée', 'livrée'].map((s) => `Commande ${order.number} ${s}`).sort(),
    );
    const mine = (await customer.agent.get('/api/v1/notifications')).body;
    expect(mine).toMatchObject({ unread: 5, meta: { total: 5 } });
    const theirs = (await admin.agent.get('/api/v1/notifications')).body;
    expect(theirs.items).toEqual([expect.objectContaining({ type: 'NEW_ORDER', link: `/admin/commandes/${order.id}` })]);

    // Rejouer l'événement ne produit aucun doublon.
    await h.prisma.orderStatusHistory.updateMany({ data: { dispatchedAt: null } });
    for (const { id } of await h.prisma.orderStatusHistory.findMany()) await h.app.get(OrderEventsListener).dispatch(id);
    expect(h.mail.sent).toHaveLength(5);
    expect((await customer.agent.get('/api/v1/notifications')).body.meta.total).toBe(5);

    const id = mine.items[0].id;
    const intruder = await h.login();
    await intruder.agent.post(`/api/v1/notifications/${id}/read`).expect(404);
    await customer.agent.post(`/api/v1/notifications/${id}/read`).expect(204);
    await customer.agent.delete(`/api/v1/notifications/${mine.items[1].id}`).expect(204);
    expect((await customer.agent.get('/api/v1/notifications')).body.unread).toBe(3);
    await customer.agent.post('/api/v1/notifications/read-all').expect(204);
    expect((await customer.agent.get('/api/v1/notifications')).body.unread).toBe(0);
  });

  it('refuse les transitions interdites ou sans changement, sans envoyer d’email', async () => {
    const p = await h.product();
    const admin = await h.login('ADMIN');
    const order = await h.order(h.agent(), p.id);
    await h.settle();
    const change = (status: string) => admin.agent.patch(`/api/v1/admin/orders/${order.id}/status`).send({ status });
    expect((await change('PENDING').expect(409)).body.code).toBe('STATUS_UNCHANGED');
    expect((await change('SHIPPED').expect(409)).body.code).toBe('INVALID_TRANSITION');
    // Deux administrateurs confirment en même temps : une seule transition.
    const both = await Promise.all([change('CONFIRMED'), change('CONFIRMED')]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    await h.settle();
    expect(h.mail.sent).toHaveLength(2);
    await change('CANCELLED').expect(200);
    await change('CONFIRMED').expect(409);
    expect(await stockOf(p.id)).toBe(10);
  });

  it('enregistre la commande même si l’email échoue, puis réessaie', async () => {
    h.mail.failure = 'Service indisponible';
    const p = await h.product();
    await h.order(h.agent(), p.id);
    await h.settle();
    const email = await h.prisma.emailLog.findFirstOrThrow();
    expect(email).toMatchObject({ status: 'PENDING', attempts: 1, lastError: 'Service indisponible' });
    expect(email.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());

    const emails = h.app.get(EmailsService);
    const due = () => h.prisma.emailLog.update({ where: { id: email.id }, data: { nextAttemptAt: new Date(0) } });
    for (let i = 0; i < 4; i++) { await due(); await emails.process(email.id); }
    expect(await h.prisma.emailLog.findUniqueOrThrow({ where: { id: email.id } })).toMatchObject({ status: 'FAILED', attempts: 5 });

    h.mail.failure = null;
    const { agent } = await h.login('ADMIN');
    expect((await agent.post(`/api/v1/admin/emails/${email.id}/retry`).expect(200)).body.status).toBe('SENT');
    await agent.post(`/api/v1/admin/emails/${email.id}/retry`).expect(409);
    expect(h.mail.sent).toHaveLength(1);
    expect(JSON.stringify((await agent.get('/api/v1/admin/emails')).body)).not.toContain('html');
  });

  it('n’annonce jamais un envoi quand Resend n’est pas configuré', async () => {
    h.mail.isConfigured = false;
    await h.order(h.agent(), (await h.product()).id);
    await h.settle();
    expect(await h.prisma.emailLog.findFirstOrThrow()).toMatchObject({ status: 'SKIPPED', sentAt: null, attempts: 0 });
  });

  it('pousse les notifications en temps réel', async () => {
    const { agent, email } = await h.login('ADMIN');
    void agent;
    const login = await h.agent().post('/api/v1/auth/login').send({ email, password: PASSWORD });
    const cookie = (login.headers['set-cookie'] as unknown as string[]).map((c) => c.split(';')[0]).join('; ');
    const abort = new AbortController();
    const url = await h.app.getUrl();
    const res = await fetch(`${url.replace('[::1]', 'localhost')}/api/v1/notifications/stream`, { headers: { cookie }, signal: abort.signal });
    expect(res.headers.get('content-type')).toContain('text/event-stream');
    const reader = res.body!.getReader();
    await h.order(h.agent(), (await h.product()).id);
    let text = '';
    while (!text.includes('event: notification')) text += new TextDecoder().decode((await reader.read()).value);
    abort.abort();
  });
});

describe('tableau de bord et clients', () => {
  it('calcule les statistiques à partir des commandes réelles', async () => {
    const [customer, admin] = [await h.login(), await h.login('ADMIN')];
    const p = await h.product({ price: 100 });
    await h.product({ stock: 0 });
    const [a, b] = [await h.order(customer.agent, p.id, 2), await h.order(customer.agent, p.id)];
    await h.order(customer.agent, p.id);
    await h.advance(admin.agent, a.id, 'CONFIRMED');
    await h.advance(admin.agent, b.id, 'CANCELLED');

    const d = (await admin.agent.get('/api/v1/admin/dashboard')).body;
    expect(d).toMatchObject({
      orders: { total: 3, byStatus: { PENDING: 1, CONFIRMED: 1, CANCELLED: 1 } },
      revenue: { confirmed: '208.000', delivered: '0.000' },
      customers: 1,
      products: { total: 2, outOfStock: 1, lowStock: 0 },
    });
    expect(d.topProducts).toEqual([expect.objectContaining({ id: p.id, quantity: 2, revenue: '200.000' })]);
    for (const [period, size] of [['7d', 7], ['30d', 30], ['12m', 12]] as const) {
      const sales = (await admin.agent.get(`/api/v1/admin/dashboard/sales?period=${period}`)).body;
      expect(sales).toHaveLength(size);
      expect(sales.at(-1)).toMatchObject({ orders: 2, revenue: '208.000' });
    }

    const found = (await admin.agent.get(`/api/v1/admin/orders?q=${a.number}`)).body;
    expect(found.items.map((o: { id: string }) => o.id)).toEqual([a.id]);
    expect((await admin.agent.get('/api/v1/admin/orders?q=salma%20trabelsi&status=CANCELLED')).body.meta.total).toBe(1);
    expect((await admin.agent.get('/api/v1/admin/orders?to=2020-01-01')).body.meta.total).toBe(0);

    const profile = (await admin.agent.get(`/api/v1/admin/customers/${customer.user.id}`)).body;
    expect(profile).toMatchObject({ orderCount: 3, totalSpent: '208.000', cancelledCount: 1 });
    expect(JSON.stringify(profile)).not.toMatch(/password|token/i);
    await admin.agent.patch(`/api/v1/admin/customers/${customer.user.id}/active`).send({ isActive: false }).expect(200);
    await customer.agent.get('/api/v1/me/orders').expect(401);
    await admin.agent.patch(`/api/v1/admin/customers/${admin.user.id}/active`).send({ isActive: false }).expect(404);
    await admin.agent.patch(`/api/v1/admin/customers/${randomUUID()}/active`).send({ isActive: false }).expect(404);
  });

  it('interdit de supprimer un produit déjà commandé', async () => {
    const p = await h.product();
    await h.order(h.agent(), p.id);
    const { agent } = await h.login('ADMIN');
    expect((await agent.delete(`/api/v1/admin/products/${p.id}`).expect(409)).body.code).toBe('PRODUCT_HAS_ORDERS');
  });
});
