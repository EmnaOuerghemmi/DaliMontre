import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { hash, verify } from '@node-rs/argon2';
import type { Role, User } from '@prisma/client';
import { randomToken, sha256 } from '../../common/crypto';
import { badRequest, conflict, unauthorized } from '../../common/errors';
import { Events, type PasswordResetRequestedEvent, type UserRegisteredEvent } from '../../common/events';
import type { AuthUser } from '../../common/types/auth-user';
import { PrismaService } from '../../prisma/prisma.service';
import type { ChangePasswordDto, RegisterDto, ResetPasswordDto, UpdateProfileDto } from './auth.dto';
import { SessionService } from './session.service';

const RESET_TTL_MS = 60 * 60_000;

@Injectable()
export class AuthService {
  /** Vérifié quand le compte n'existe pas, pour que la réponse prenne le même temps. */
  private readonly dummyHash = hash(randomToken());

  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionService,
    private readonly events: EventEmitter2,
  ) {}

  async register({ password, ...profile }: RegisterDto): Promise<AuthUser> {
    if (await this.prisma.user.findUnique({ where: { email: profile.email } })) {
      throw conflict('EMAIL_TAKEN', 'Un compte existe déjà avec cette adresse email.');
    }
    const user = await this.prisma.user.create({
      data: { ...profile, passwordHash: await hash(password), role: { connect: { name: 'CUSTOMER' } } },
      include: { role: true },
    });
    this.events.emit(Events.UserRegistered, { userId: user.id } satisfies UserRegisteredEvent);
    return toAuthUser(user);
  }

  async login(email: string, password: string): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({ where: { email }, include: { role: true } });
    const valid = await verify(user?.passwordHash ?? (await this.dummyHash), password);
    if (!user || !valid) throw unauthorized('INVALID_CREDENTIALS', 'Email ou mot de passe incorrect.');
    if (!user.isActive) throw unauthorized('ACCOUNT_DISABLED', 'Ce compte est désactivé. Contactez la boutique.');
    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    return toAuthUser(user);
  }

  async requestPasswordReset(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user?.isActive) return;
    const token = randomToken();
    const reset = await this.prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + RESET_TTL_MS) },
    });
    this.events.emit(Events.PasswordResetRequested, {
      userId: user.id,
      resetId: reset.id,
      token,
    } satisfies PasswordResetRequestedEvent);
  }

  async resetPassword({ token, password }: ResetPasswordDto) {
    const passwordHash = await hash(password);
    await this.prisma.$transaction(async (tx) => {
      const tokenHash = sha256(token);
      const consumed = await tx.passwordResetToken.updateMany({
        where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      });
      if (!consumed.count) throw badRequest('INVALID_RESET_TOKEN', 'Ce lien a expiré ou a déjà servi. Demandez-en un nouveau.');
      const { userId } = await tx.passwordResetToken.findUniqueOrThrow({ where: { tokenHash } });
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      // Les autres liens encore valides ne doivent plus fonctionner.
      await tx.passwordResetToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: new Date() } });
      await this.sessions.revokeAll(userId, tx);
    });
  }

  async changePassword(userId: string, { currentPassword, newPassword }: ChangePasswordDto) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await verify(user.passwordHash, currentPassword))) {
      throw badRequest('WRONG_PASSWORD', 'Le mot de passe actuel est incorrect.');
    }
    const passwordHash = await hash(newPassword);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      await this.sessions.revokeAll(userId, tx);
    });
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<AuthUser> {
    return toAuthUser(await this.prisma.user.update({ where: { id: userId }, data: dto, include: { role: true } }));
  }

  async getById(userId: string): Promise<AuthUser> {
    return toAuthUser(await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { role: true } }));
  }
}

function toAuthUser({ id, email, firstName, lastName, phone, role }: User & { role: Role }): AuthUser {
  return { id, email, firstName, lastName, phone, role: role.name };
}
