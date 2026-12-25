import { Injectable, OnModuleDestroy } from '@nestjs/common';
import type { NotificationType } from '@prisma/client';
import { finalize, interval, map, merge, type Observable, Subject, takeUntil, timer } from 'rxjs';
import { notFound } from '../../common/errors';
import { paginated, type Pagination, skipTake } from '../../common/pagination';
import { PrismaService } from '../../prisma/prisma.service';

export interface NotifyInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link: string | null;
  /** Unique par destinataire et par événement : un événement rejoué ne crée pas de doublon. */
  dedupeKey: string;
}

const HEARTBEAT_MS = 25_000;
/** Le flux est rouvert régulièrement : un compte déconnecté ou désactivé cesse de le recevoir. */
const STREAM_LIFETIME_MS = 14 * 60_000;

@Injectable()
export class NotificationsService implements OnModuleDestroy {
  /** Connexions ouvertes sur cette instance. Avec plusieurs instances, remplacer par Redis pub/sub. */
  private readonly streams = new Map<string, Set<Subject<void>>>();
  private readonly shutdown = new Subject<void>();

  constructor(private readonly prisma: PrismaService) {}

  onModuleDestroy() {
    this.shutdown.next();
  }

  async notify(inputs: NotifyInput[]) {
    if (!inputs.length) return;
    await this.prisma.notification.createMany({ data: inputs, skipDuplicates: true });
    for (const userId of new Set(inputs.map((i) => i.userId))) this.streams.get(userId)?.forEach((s) => s.next());
  }

  async notifyAdmins(input: Omit<NotifyInput, 'userId'>) {
    const admins = await this.prisma.user.findMany({ where: { isActive: true, role: { name: 'ADMIN' } }, select: { id: true } });
    await this.notify(admins.map(({ id }) => ({ ...input, userId: id, dedupeKey: `${input.dedupeKey}:${id}` })));
  }

  /** Le flux signale seulement qu'il y a du nouveau ; le client relit ensuite la liste par l'API. */
  stream(userId: string): Observable<{ data: string; type: string }> {
    const subject = new Subject<void>();
    const set = this.streams.get(userId) ?? new Set();
    this.streams.set(userId, set.add(subject));
    return merge(
      subject.pipe(map(() => ({ type: 'notification', data: 'new' }))),
      interval(HEARTBEAT_MS).pipe(map(() => ({ type: 'ping', data: '' }))),
    ).pipe(
      takeUntil(merge(timer(STREAM_LIFETIME_MS), this.shutdown)),
      finalize(() => {
        set.delete(subject);
        if (!set.size) this.streams.delete(userId);
      }),
    );
  }

  async list(userId: string, page: Pagination) {
    const [items, total, unread] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        ...skipTake(page),
        select: { id: true, type: true, title: true, message: true, link: true, readAt: true, createdAt: true },
      }),
      this.prisma.notification.count({ where: { userId } }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
    ]);
    return { ...paginated(items, total, page), unread };
  }

  async markRead(userId: string, id: string) {
    const { count } = await this.prisma.notification.updateMany({ where: { id, userId }, data: { readAt: new Date() } });
    if (!count) throw notFound('Notification');
  }

  async markAllRead(userId: string) {
    await this.prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
  }

  async remove(userId: string, id: string) {
    const { count } = await this.prisma.notification.deleteMany({ where: { id, userId } });
    if (!count) throw notFound('Notification');
  }
}
