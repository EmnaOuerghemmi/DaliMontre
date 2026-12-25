import { Global, Injectable, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '@prisma/client';
import { AppConfig } from '../config/app-config';

/** Client utilisable dans ou hors transaction. */
export type Db = Prisma.TransactionClient;

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(config: AppConfig) {
    super({ adapter: createAdapter(config.get('DATABASE_URL')) });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}

export function createAdapter(url: string) {
  // L'adaptateur pg ignore le paramètre `schema` de l'URL. On le lui passe pour les requêtes Prisma,
  // et on fixe search_path pour les requêtes SQL brutes.
  const parsed = new URL(url);
  const schema = parsed.searchParams.get('schema') ?? undefined;
  // pg vérifie aujourd'hui le certificat avec `require`, mais annonce qu'il cessera de le faire : on le demande explicitement.
  if (parsed.searchParams.get('sslmode') === 'require') parsed.searchParams.set('sslmode', 'verify-full');
  // Une base Neon en veille met quelques secondes à répondre. Une connexion gardée une minute évite de renégocier TLS à chaque page.
  // 20 connexions : avec 50 ms de réseau par requête, les 10 par défaut font attendre les visiteurs simultanés.
  const pool = { connectionString: parsed.toString(), max: 20, connectionTimeoutMillis: 15_000, idleTimeoutMillis: 60_000 };
  return new PrismaPg({ ...pool, ...(schema && { options: `-c search_path="${schema}"` }) }, { schema });
}

@Global()
@Module({ providers: [PrismaService], exports: [PrismaService] })
export class PrismaModule {}
