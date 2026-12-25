import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import { cleanupOpenApiDoc } from 'nestjs-zod';
import { AppModule } from './app.module';
import { configureApp } from './bootstrap';
import { AppConfig } from './config/app-config';

async function main() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  configureApp(app);

  const options = new DocumentBuilder()
    .setTitle('API Boutique de montres')
    .setDescription('Authentification par cookie HttpOnly : appelez POST /auth/login, puis les autres routes.')
    .setVersion('1.0')
    .addCookieAuth('access_token')
    .build();
  SwaggerModule.setup('api/docs', app, () => cleanupOpenApiDoc(SwaggerModule.createDocument(app, options)));

  const port = app.get(AppConfig).get('PORT');
  const server = await app.listen(port);
  // Plus long que les 60 s habituelles des proxys : sinon une connexion réutilisée peut être coupée en plein envoi.
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  app.get(Logger).log(`API : http://localhost:${port}/api/v1, documentation : http://localhost:${port}/api/docs`);
}

void main();
