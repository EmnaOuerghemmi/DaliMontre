import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AppConfig } from '../../config/app-config';
import { forbidden } from '../errors';

/** Protection CSRF, en complément de SameSite=Lax : une écriture venue d'une autre origine est refusée. */
@Injectable()
export class OriginGuard implements CanActivate {
  constructor(private readonly config: AppConfig) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return true;
    const origin = request.headers.origin;
    // Les navigateurs envoient toujours Origin sur une écriture ; son absence signale un client non navigateur.
    if (!origin || this.config.allowedOrigins.includes(origin)) return true;
    // Swagger, servi par l'API elle-même.
    if (!this.config.isProduction && origin === `http://localhost:${this.config.get('PORT')}`) return true;
    throw forbidden('Origine de la requête non autorisée.');
  }
}
