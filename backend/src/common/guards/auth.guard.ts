import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { RoleName } from '@prisma/client';
import { AppConfig } from '../../config/app-config';
import { PrismaService } from '../../prisma/prisma.service';
import { AUTH_MODE, ROLES } from '../decorators/auth.decorators';
import { forbidden, unauthorized } from '../errors';
import type { AppRequest, AuthUser } from '../types/auth-user';

export const ACCESS_COOKIE = 'access_token';
/** Témoin sans secret : indique au serveur qu'une session renouvelable existe. */
export const SESSION_COOKIE = 'has_session';

/**
 * Garde global. Le rôle et l'état du compte sont relus en base à chaque requête :
 * un compte désactivé ou rétrogradé perd ses droits immédiatement, sans attendre l'expiration du jeton.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const mode = this.reflector.getAllAndOverride<string>(AUTH_MODE, targets);
    if (mode === 'anonymous') return true;
    const roles = this.reflector.getAllAndOverride<RoleName[]>(ROLES, targets);
    const request = context.switchToHttp().getRequest<AppRequest>();

    request.user = await this.resolveUser(request);
    if (!request.user) {
      // Jeton d'accès expiré : on demande un renouvellement au lieu de traiter le client comme un visiteur,
      // sinon il verrait un panier de visiteur.
      if (request.cookies?.[SESSION_COOKIE]) throw unauthorized('SESSION_EXPIRED', 'Votre session a expiré.');
      if (mode === 'public') return true;
      throw unauthorized();
    }
    if (roles?.length && !roles.includes(request.user.role)) throw forbidden();
    return true;
  }

  private async resolveUser(request: AppRequest): Promise<AuthUser | undefined> {
    const token = request.cookies?.[ACCESS_COOKIE] as string | undefined;
    if (!token) return undefined;
    let userId: string;
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string }>(token, {
        secret: this.config.get('JWT_ACCESS_SECRET'),
        algorithms: ['HS256'],
      });
      userId = payload.sub;
    } catch {
      return undefined;
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId }, include: { role: true } });
    if (!user?.isActive) return undefined;
    const { id, email, firstName, lastName, phone } = user;
    return { id, email, firstName, lastName, phone, role: user.role.name };
  }
}
