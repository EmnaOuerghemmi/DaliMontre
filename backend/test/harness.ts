import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { hash } from '@node-rs/argon2';
import type { Prisma, Product } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { EmailTransport, type OutgoingEmail } from '../src/integrations/resend/email-transport';
import { PrismaService } from '../src/prisma/prisma.service';

export const PASSWORD = 'motdepasse1';

/** Remplace Resend : retient les messages et peut simuler une panne. */
export class FakeTransport {
  isConfigured = true;
  sent: OutgoingEmail[] = [];
  failure: string | null = null;

  async send(email: OutgoingEmail) {
    if (this.failure) throw new Error(this.failure);
    this.sent.push(email);
    return `fake-${this.sent.length}`;
  }
}

export type Agent = ReturnType<typeof request.agent>;

export class Harness {
  readonly mail = new FakeTransport();
  app!: NestExpressApplication;
  prisma!: PrismaService;
  private seq = 0;

  async start() {
    const module = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(EmailTransport).useValue(this.mail).compile();
    this.app = module.createNestApplication<NestExpressApplication>();
    configureApp(this.app);
    await this.app.listen(0);
    this.prisma = this.app.get(PrismaService);
    return this;
  }

  async stop() {
    await this.settle();
    await this.app.close();
  }

  async reset() {
    await this.settle();
    this.mail.sent = [];
    this.mail.failure = null;
    this.mail.isConfigured = true;
    const tables = await this.prisma.$queryRaw<{ tablename: string }[]>`
      SELECT tablename FROM pg_tables WHERE schemaname = current_schema() AND tablename <> '_prisma_migrations'`;
    await this.prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(', ')} CASCADE`);
    await this.prisma.role.createMany({ data: [{ name: 'CUSTOMER' }, { name: 'ADMIN' }] });
  }

  agent(): Agent {
    return request.agent(this.app.getHttpServer());
  }

  /** Attend la fin des traitements asynchrones (notifications, emails). */
  async settle() {
    await this.until(async () => (await this.prisma.orderStatusHistory.count({ where: { dispatchedAt: null } })) === 0).catch(() => undefined);
  }

  async until(check: () => Promise<boolean>, timeoutMs = 4000) {
    const end = Date.now() + timeoutMs;
    while (!(await check())) {
      if (Date.now() > end) throw new Error('Condition non atteinte dans le délai');
      await new Promise((r) => setTimeout(r, 20));
    }
  }

  async login(role: 'CUSTOMER' | 'ADMIN' = 'CUSTOMER') {
    const n = ++this.seq;
    const email = `${role.toLowerCase()}${n}@exemple.tn`;
    const user = await this.prisma.user.create({
      data: { email, passwordHash: await hash(PASSWORD), firstName: `Prénom${n}`, lastName: 'Nom', role: { connect: { name: role } } },
    });
    const agent = this.agent();
    await agent.post('/api/v1/auth/login').send({ email, password: PASSWORD }).expect(200);
    return { agent, user, email };
  }

  async product(data: Partial<Prisma.ProductUncheckedCreateInput> = {}, variants: { name: string; stock: number; priceDelta?: number }[] = []): Promise<Product> {
    const n = ++this.seq;
    const categoryId = data.categoryId ?? (await this.prisma.category.create({ data: { name: `Catégorie ${n}`, slug: `categorie-${n}` } })).id;
    const brandId = data.brandId ?? (await this.prisma.brand.create({ data: { name: `Marque ${n}`, slug: `marque-${n}` } })).id;
    const price = data.price ?? 100;
    return this.prisma.product.create({
      data: {
        name: `Montre ${n}`,
        slug: `montre-${n}`,
        description: 'Description',
        sku: `SKU-${n}`,
        stock: variants.length ? variants.reduce((s, v) => s + v.stock, 0) : 10,
        isPublished: true,
        ...data,
        price,
        effectivePrice: data.salePrice ?? price,
        categoryId,
        brandId,
        images: { create: [{ url: 'https://exemple.tn/a.jpg' }] },
        variants: { create: variants.map((v, i) => ({ ...v, sku: `SKU-${n}-${i}`, position: i })) },
      },
    });
  }

  orderBody(expectedTotal: string, extra: Record<string, unknown> = {}) {
    return {
      firstName: 'Salma',
      lastName: 'Trabelsi',
      email: 'salma@exemple.tn',
      phone: '20 123 456',
      governorate: 'Tunis',
      city: 'La Marsa',
      postalCode: '2070',
      addressLine: '12 rue des Jasmins',
      paymentMethod: 'CASH_ON_DELIVERY',
      acceptTerms: true,
      idempotencyKey: randomUUID(),
      expectedTotal,
      ...extra,
    };
  }

  /** Ajoute un article puis commande, en reprenant le total affiché par le panier. */
  async order(agent: Agent, productId: string, quantity = 1, variantId?: string) {
    const cart = await agent.post('/api/v1/cart/items').send({ productId, variantId, quantity }).expect(200);
    const res = await agent.post('/api/v1/orders').send(this.orderBody(cart.body.total)).expect(201);
    return res.body as { id: string; number: string; total: string };
  }

  async advance(admin: Agent, orderId: string, ...statuses: string[]) {
    for (const status of statuses) await admin.patch(`/api/v1/admin/orders/${orderId}/status`).send({ status }).expect(200);
  }
}
