import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import type { EmailStatus, Prisma } from '@prisma/client';
import { conflict, notFound } from '../../common/errors';
import { paginated, type Pagination, skipTake } from '../../common/pagination';
import { AppConfig } from '../../config/app-config';
import { EmailTransport } from '../../integrations/resend/email-transport';
import { type EmailContent, renderEmail } from '../../integrations/resend/templates/layout';
import { PrismaService } from '../../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';

export const MAX_ATTEMPTS = 5;
const RETRY_DELAYS_MIN = [1, 5, 15, 60];
/** Pendant l'envoi, la ligne est réservée ; un arrêt brutal la rend disponible après ce délai. */
const LEASE_MS = 5 * 60_000;

interface EnqueueInput {
  dedupeKey: string;
  type: string;
  to: string;
  subject: string;
  content: EmailContent;
}

/**
 * File d'envoi persistée dans EmailLog. Un email est enregistré avant d'être envoyé,
 * et `dedupeKey` garantit un seul message par événement. Un échec ne touche jamais l'opération métier.
 */
@Injectable()
export class EmailsService implements OnApplicationBootstrap {
  private readonly logger = new Logger(EmailsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly transport: EmailTransport,
    private readonly settings: SettingsService,
    private readonly config: AppConfig,
  ) {}

  onApplicationBootstrap() {
    void this.processDue().catch((e: Error) => this.logger.error(`Reprise des emails : ${e.message}`));
  }

  async enqueue({ dedupeKey, type, to, subject, content }: EnqueueInput) {
    const settings = await this.settings.get();
    const html = renderEmail(
      { storeName: settings.storeName, siteUrl: this.config.get('FRONTEND_URL'), phone: settings.phone, email: settings.email },
      content,
    );
    const { count } = await this.prisma.emailLog.createMany({
      data: [{ dedupeKey, type, recipient: to, subject, html }],
      skipDuplicates: true,
    });
    if (!count) return;
    const { id } = await this.prisma.emailLog.findUniqueOrThrow({ where: { dedupeKey }, select: { id: true } });
    await this.process(id);
  }

  async process(id: string): Promise<void> {
    const claimed = await this.prisma.emailLog.updateMany({
      where: { id, status: 'PENDING', nextAttemptAt: { lte: new Date() } },
      data: { nextAttemptAt: new Date(Date.now() + LEASE_MS) },
    });
    if (!claimed.count) return;
    const email = await this.prisma.emailLog.findUniqueOrThrow({ where: { id } });
    const settings = await this.settings.get();

    const skipReason = !settings.emailsEnabled
      ? 'Envoi désactivé dans les paramètres de la boutique'
      : !this.transport.isConfigured
        ? 'Resend non configuré (RESEND_API_KEY et EMAIL_FROM)'
        : null;
    if (skipReason || !email.html) {
      const keepHtml = email.type !== 'PASSWORD_RESET' || !this.config.isProduction;
      await this.update(id, { status: 'SKIPPED', lastError: skipReason ?? 'Contenu effacé', ...(!keepHtml && { html: null }) });
      this.logger.warn(`Email ${email.type} non envoyé : ${skipReason ?? 'contenu effacé'}`);
      return;
    }

    const attempts = email.attempts + 1;
    try {
      const providerId = await this.transport.send({
        to: email.recipient,
        subject: email.subject,
        html: email.html,
        fromName: settings.emailFromName,
        replyTo: settings.emailReplyTo,
        idempotencyKey: email.dedupeKey,
      });
      await this.update(id, { status: 'SENT', attempts, providerId, sentAt: new Date(), lastError: null, html: null });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const delay = RETRY_DELAYS_MIN[attempts - 1];
      const exhausted = attempts >= MAX_ATTEMPTS || delay === undefined;
      this.logger.error(`Email ${email.type} (${id}), tentative ${attempts}/${MAX_ATTEMPTS} : ${message}`);
      await this.update(id, {
        status: exhausted ? 'FAILED' : 'PENDING',
        attempts,
        lastError: message.slice(0, 500),
        ...(!exhausted && { nextAttemptAt: new Date(Date.now() + delay * 60_000) }),
      });
      if (!exhausted) setTimeout(() => void this.process(id).catch((e: Error) => this.logger.error(`Email ${id} : ${e.message}`)), delay * 60_000 + 1000).unref();
    }
  }

  /**
   * Filet de sécurité : les nouveaux essais ont leur propre minuterie, perdue si l'API redémarre. Interroger la base
   * chaque minute l'empêcherait de se mettre en veille et épuiserait le quota mensuel de Neon.
   */
  @Cron(CronExpression.EVERY_30_MINUTES)
  async processDue() {
    if (this.config.get('NODE_ENV') === 'test') return;
    const due = await this.prisma.emailLog.findMany({
      where: { status: 'PENDING', nextAttemptAt: { lte: new Date() } },
      orderBy: { nextAttemptAt: 'asc' },
      take: 20,
      select: { id: true },
    });
    for (const { id } of due) await this.process(id);
  }

  async list(page: Pagination, status?: EmailStatus) {
    const where: Prisma.EmailLogWhereInput = { status };
    const [items, total] = await Promise.all([
      this.prisma.emailLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...skipTake(page),
        // `html` n'est jamais exposé : il peut contenir un lien de réinitialisation.
        select: { id: true, type: true, recipient: true, subject: true, status: true, attempts: true, lastError: true, sentAt: true, nextAttemptAt: true, createdAt: true },
      }),
      this.prisma.emailLog.count({ where }),
    ]);
    return { ...paginated(items, total, page), transportConfigured: this.transport.isConfigured };
  }

  async retry(id: string) {
    const email = await this.prisma.emailLog.findUnique({ where: { id } });
    if (!email) throw notFound('Email');
    if (!['FAILED', 'SKIPPED'].includes(email.status) || !email.html) {
      throw conflict('EMAIL_NOT_RETRYABLE', 'Seul un email en échec ou ignoré peut être renvoyé.');
    }
    await this.update(id, { status: 'PENDING', attempts: 0, nextAttemptAt: new Date() });
    await this.process(id);
    const { status, lastError } = await this.prisma.emailLog.findUniqueOrThrow({ where: { id } });
    return { status, lastError };
  }

  private update(id: string, data: Prisma.EmailLogUpdateInput) {
    return this.prisma.emailLog.update({ where: { id }, data });
  }
}
