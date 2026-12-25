import { Global, Injectable, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { type Env, validateEnv } from './env';
import { ENV_FILES } from './env-files';

/** Accès typé à la configuration validée au démarrage. */
@Injectable()
export class AppConfig {
  constructor(private readonly config: ConfigService<Env, true>) {}

  get<K extends keyof Env>(key: K): Env[K] {
    return this.config.get(key, { infer: true }) as Env[K];
  }

  get isProduction() {
    return this.get('NODE_ENV') === 'production';
  }

  get allowedOrigins(): string[] {
    const extra = this.get('ALLOWED_ORIGINS')?.split(',') ?? [];
    return [this.get('FRONTEND_URL'), ...extra].map((o) => o.trim().replace(/\/$/, '')).filter(Boolean);
  }
}

@Global()
@Module({
  imports: [ConfigModule.forRoot({ envFilePath: ENV_FILES, validate: validateEnv, cache: true })],
  providers: [AppConfig],
  exports: [AppConfig],
})
export class AppConfigModule {}
