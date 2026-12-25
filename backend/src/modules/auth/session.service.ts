import { randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { RoleName } from '@prisma/client';
import type { CookieOptions, Response } from 'express';
import { randomToken, sha256 } from '../../common/crypto';
import { unauthorized } from '../../common/errors';
import { ACCESS_COOKIE, SESSION_COOKIE } from '../../common/guards/auth.guard';
import { AppConfig } from '../../config/app-config';
import { type Db, PrismaService } from '../../prisma/prisma.service';

export const REFRESH_COOKIE = 'refresh_token';
const REFRESH_PATH = '/api/v1/auth';
const ACCESS_TTL_MS = 15 * 60_000;
const REFRESH_TTL_MS: Record<RoleName, number> = { CUSTOMER: 30 * 86_400_000, ADMIN: 12 * 3_600_000 };
/** Deux onglets peuvent renouveler en même temps : l'ancien jeton reste accepté pendant ce délai. */
const ROTATION_GRACE_MS = 20_000;

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
}

@Injectable()
export class SessionService {
  private readonly logger = new Logger(SessionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: AppConfig,
  ) {}

  async create(userId: string, role: RoleName, familyId: string = randomUUID()): Promise<SessionTokens> {
    const refreshToken = randomToken(48);
    const refreshExpiresAt = new Date(Date.now() + REFRESH_TTL_MS[role]);
    await this.prisma.refreshToken.create({
      data: { userId, familyId, tokenHash: sha256(refreshToken), expiresAt: refreshExpiresAt },
    });
    const accessToken = await this.jwt.signAsync(
      { sub: userId },
      { secret: this.config.get('JWT_ACCESS_SECRET'), algorithm: 'HS256', expiresIn: ACCESS_TTL_MS / 1000 },
    );
    return { accessToken, refreshToken, refreshExpiresAt };
  }

  async rotate(refreshToken: string | undefined): Promise<{ tokens: SessionTokens; userId: string }> {
    const expired = () => unauthorized('SESSION_EXPIRED', 'Votre session a expiré. Reconnectez-vous.');
    if (!refreshToken) throw expired();
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(refreshToken) },
      include: { user: { include: { role: true } } },
    });
    if (!stored || stored.revokedAt || stored.expiresAt < new Date() || !stored.user.isActive) throw expired();

    const rotated = await this.prisma.refreshToken.updateMany({
      where: { id: stored.id, rotatedAt: null, revokedAt: null },
      data: { rotatedAt: new Date() },
    });
    if (rotated.count === 0) {
      const fresh = await this.prisma.refreshToken.findUniqueOrThrow({ where: { id: stored.id } });
      const withinGrace = !fresh.revokedAt && fresh.rotatedAt && Date.now() - fresh.rotatedAt.getTime() < ROTATION_GRACE_MS;
      if (!withinGrace) {
        this.logger.warn(`Réutilisation d'un refresh token : session ${stored.familyId} révoquée.`);
        await this.revokeFamily(stored.familyId);
        throw expired();
      }
    }
    return { tokens: await this.create(stored.userId, stored.user.role.name, stored.familyId), userId: stored.userId };
  }

  async revokeByToken(refreshToken: string | undefined) {
    if (!refreshToken) return;
    const stored = await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256(refreshToken) } });
    if (stored) await this.revokeFamily(stored.familyId);
  }

  async revokeAll(userId: string, db: Db = this.prisma) {
    await db.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  private async revokeFamily(familyId: string) {
    await this.prisma.refreshToken.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  setCookies(res: Response, tokens: SessionTokens) {
    const base = this.cookieOptions();
    const refreshMs = tokens.refreshExpiresAt.getTime() - Date.now();
    res.cookie(ACCESS_COOKIE, tokens.accessToken, { ...base, maxAge: ACCESS_TTL_MS });
    res.cookie(REFRESH_COOKIE, tokens.refreshToken, { ...base, path: REFRESH_PATH, maxAge: refreshMs });
    res.cookie(SESSION_COOKIE, '1', { ...base, maxAge: refreshMs });
  }

  clearCookies(res: Response) {
    const base = this.cookieOptions();
    res.clearCookie(ACCESS_COOKIE, base);
    res.clearCookie(SESSION_COOKIE, base);
    res.clearCookie(REFRESH_COOKIE, { ...base, path: REFRESH_PATH });
  }

  cookieOptions(): CookieOptions {
    return { httpOnly: true, secure: this.config.isProduction, sameSite: 'lax', path: '/' };
  }
}
