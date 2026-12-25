import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppConfig } from './config/app-config';
import { LOCAL_UPLOAD_DIR } from './integrations/cloudinary/image-storage';

/** Configuration HTTP commune au serveur et aux tests d'intégration. */
export function configureApp(app: NestExpressApplication) {
  const config = app.get(AppConfig);
  app.set('trust proxy', config.get('TRUST_PROXY'));
  app.set('query parser', 'simple');
  app.setGlobalPrefix('api/v1');
  app.use(
    helmet({
      // Swagger charge des scripts en ligne ; l'API elle-même ne renvoie que du JSON.
      contentSecurityPolicy: config.isProduction,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(cookieParser());
  app.enableCors({ origin: config.allowedOrigins, credentials: true });
  app.enableShutdownHooks();
  if (!config.get('CLOUDINARY_CLOUD_NAME')) app.useStaticAssets(LOCAL_UPLOAD_DIR, { prefix: '/uploads', maxAge: '7d', index: false });
}
