import { Harness, PASSWORD } from './harness';

const h = new Harness();
beforeAll(() => h.start());
afterAll(() => h.stop());
beforeEach(() => h.reset());

const cookie = (res: { headers: Record<string, unknown> }, name: string) =>
  (res.headers['set-cookie'] as string[]).find((c) => c.startsWith(`${name}=`))?.split(';')[0] ?? '';
const newUser = { firstName: 'Amine', lastName: 'Ben Ali', email: 'Amine@Exemple.tn', password: PASSWORD, phone: '' };

describe('inscription et connexion', () => {
  it('crée un client, ouvre la session et envoie un seul email de bienvenue', async () => {
    const agent = h.agent();
    const res = await agent.post('/api/v1/auth/register').send({ ...newUser, role: 'ADMIN' }).expect(201);
    expect(res.body.user).toMatchObject({ email: 'amine@exemple.tn', role: 'CUSTOMER' });
    expect(JSON.stringify(res.body)).not.toMatch(/password|hash/i);
    for (const c of res.headers['set-cookie'] as unknown as string[]) expect(c).toMatch(/HttpOnly.*SameSite=Lax/i);
    expect((await agent.get('/api/v1/auth/me')).body.user.email).toBe('amine@exemple.tn');
    await h.until(async () => h.mail.sent.length === 1);
    expect(h.mail.sent[0]).toMatchObject({ to: 'amine@exemple.tn', subject: 'Votre compte est créé' });
    const stored = await h.prisma.user.findFirstOrThrow();
    expect(stored.passwordHash).toMatch(/^\$argon2id\$/);
  });

  it('refuse un email déjà utilisé et des champs invalides', async () => {
    await h.agent().post('/api/v1/auth/register').send(newUser).expect(201);
    expect((await h.agent().post('/api/v1/auth/register').send(newUser).expect(409)).body.code).toBe('EMAIL_TAKEN');
    const res = await h.agent().post('/api/v1/auth/register').send({ ...newUser, email: 'x', password: 'court' }).expect(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.details.map((d: { field: string }) => d.field)).toEqual(expect.arrayContaining(['email', 'password']));
  });

  it('répond de la même façon à un email inconnu et à un mauvais mot de passe', async () => {
    const { email } = await h.login();
    const a = await h.agent().post('/api/v1/auth/login').send({ email, password: 'mauvais123' }).expect(401);
    const b = await h.agent().post('/api/v1/auth/login').send({ email: 'inconnu@exemple.tn', password: 'mauvais123' }).expect(401);
    expect(a.body).toEqual(b.body);
  });
});

describe('sessions', () => {
  it('renouvelle le jeton puis révoque toute la session si un ancien jeton est réutilisé', async () => {
    const { user, email } = await h.login();
    const login = await h.agent().post('/api/v1/auth/login').send({ email, password: PASSWORD });
    const first = cookie(login, 'refresh_token');
    const second = cookie(await h.agent().post('/api/v1/auth/refresh').set('Cookie', first).expect(200), 'refresh_token');
    expect(second).not.toBe(first);

    // Deux onglets : l'ancien jeton reste toléré quelques secondes.
    await h.agent().post('/api/v1/auth/refresh').set('Cookie', first).expect(200);

    await h.prisma.refreshToken.updateMany({ where: { userId: user.id, rotatedAt: { not: null } }, data: { rotatedAt: new Date(Date.now() - 60_000) } });
    await h.agent().post('/api/v1/auth/refresh').set('Cookie', first).expect(401);
    await h.agent().post('/api/v1/auth/refresh').set('Cookie', second).expect(401);
  });

  it('demande un renouvellement quand seul le jeton d’accès a expiré', async () => {
    const res = await h.agent().get('/api/v1/cart').set('Cookie', 'has_session=1').expect(401);
    expect(res.body.code).toBe('SESSION_EXPIRED');
  });

  it('coupe l’accès immédiatement quand le compte est désactivé, et à la déconnexion', async () => {
    const { agent, user } = await h.login();
    await agent.get('/api/v1/me/orders').expect(200);
    await h.prisma.user.update({ where: { id: user.id }, data: { isActive: false } });
    await agent.get('/api/v1/me/orders').expect(401);

    const other = await h.login();
    await other.agent.post('/api/v1/auth/logout').expect(204);
    await other.agent.get('/api/v1/me/orders').expect(401);
  });
});

describe('mot de passe', () => {
  it('réinitialise avec un lien à usage unique et ferme les sessions ouvertes', async () => {
    const { user, email } = await h.login();
    await h.agent().post('/api/v1/auth/forgot-password').send({ email: 'inconnu@exemple.tn' }).expect(204);
    await h.agent().post('/api/v1/auth/forgot-password').send({ email }).expect(204);
    await h.until(async () => h.mail.sent.length === 1);
    const token = /token=([\w-]+)/.exec(h.mail.sent[0]!.html)![1];
    await h.until(async () => (await h.prisma.emailLog.count({ where: { status: 'SENT', html: null } })) === 1);

    await h.agent().post('/api/v1/auth/reset-password').send({ token, password: 'nouveau123' }).expect(204);
    await h.agent().post('/api/v1/auth/reset-password').send({ token, password: 'encore1234' }).expect(400);
    expect(await h.prisma.refreshToken.count({ where: { userId: user.id, revokedAt: null } })).toBe(0);
    await h.agent().post('/api/v1/auth/login').send({ email, password: 'nouveau123' }).expect(200);
  });

  it('exige le mot de passe actuel pour en changer', async () => {
    const { agent } = await h.login();
    await agent.post('/api/v1/auth/change-password').send({ currentPassword: 'faux1234', newPassword: 'nouveau123' }).expect(400);
    await agent.post('/api/v1/auth/change-password').send({ currentPassword: PASSWORD, newPassword: 'nouveau123' }).expect(204);
    await agent.get('/api/v1/me/orders').expect(200);
  });
});

describe('permissions', () => {
  const adminRoutes = ['dashboard', 'dashboard/sales', 'products', 'orders', 'customers', 'reviews', 'community/posts', 'community/comments', 'community/reports', 'categories', 'brands', 'settings', 'emails', 'newsletter'];

  it('réserve toutes les routes du back-office aux administrateurs', async () => {
    const [customer, admin] = [await h.login(), await h.login('ADMIN')];
    for (const route of adminRoutes) {
      await h.agent().get(`/api/v1/admin/${route}`).expect(401);
      await customer.agent.get(`/api/v1/admin/${route}`).expect(403);
      await admin.agent.get(`/api/v1/admin/${route}`).expect(200);
    }
  });

  it('refuse une écriture venue d’un autre site', async () => {
    const { agent } = await h.login();
    await agent.post('/api/v1/auth/logout').set('Origin', 'https://site-pirate.example').expect(403);
    await agent.post('/api/v1/auth/logout').set('Origin', 'http://localhost:3000').expect(204);
  });
});
