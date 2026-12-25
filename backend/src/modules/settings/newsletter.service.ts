import { Injectable } from '@nestjs/common';
import { conflict } from '../../common/errors';
import { paginated, type Pagination, skipTake } from '../../common/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { SettingsService } from './settings.service';

@Injectable()
export class NewsletterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  async subscribe(email: string) {
    if (!(await this.settings.get()).newsletterEnabled) {
      throw conflict('NEWSLETTER_DISABLED', "L'inscription à la newsletter est fermée pour le moment.");
    }
    // Même réponse que l'adresse soit déjà inscrite ou non.
    await this.prisma.newsletterSubscriber.upsert({ where: { email }, create: { email }, update: {} });
  }

  async list(page: Pagination) {
    const [items, total] = await Promise.all([
      this.prisma.newsletterSubscriber.findMany({ orderBy: { createdAt: 'desc' }, ...skipTake(page) }),
      this.prisma.newsletterSubscriber.count(),
    ]);
    return paginated(items, total, page);
  }

  async remove(id: string) {
    await this.prisma.newsletterSubscriber.delete({ where: { id } });
  }
}
