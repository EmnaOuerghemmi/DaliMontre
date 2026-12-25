import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Cron, CronExpression } from '@nestjs/schedule';
import { type CommunityReportedEvent, Events, type OrderStatusChangedEvent } from '../../common/events';
import { displayMoney } from '../../common/money';
import { AppConfig } from '../../config/app-config';
import { ORDER_COPY, orderEmail } from '../../integrations/resend/templates/order.templates';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailsService } from '../emails/emails.service';
import { SettingsService } from '../settings/settings.service';
import { NotificationsService } from './notifications.service';

/** Transforme les événements métier en notifications et en emails. */
@Injectable()
export class OrderEventsListener implements OnApplicationBootstrap {
  private readonly logger = new Logger(OrderEventsListener.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly emails: EmailsService,
    private readonly settings: SettingsService,
    private readonly config: AppConfig,
  ) {}

  onApplicationBootstrap() {
    void this.recover().catch((e: Error) => this.logger.error(`Reprise des commandes : ${e.message}`));
  }

  @OnEvent(Events.OrderStatusChanged)
  async onStatusChanged({ historyId }: OrderStatusChangedEvent) {
    await this.dispatch(historyId);
  }

  /** Reprend les changements dont le traitement a été interrompu, par exemple par un redémarrage. */
  @Cron(CronExpression.EVERY_30_MINUTES)
  async recover() {
    if (this.config.get('NODE_ENV') === 'test') return;
    const missed = await this.prisma.orderStatusHistory.findMany({
      where: { dispatchedAt: null, createdAt: { lt: new Date(Date.now() - 60_000) } },
      orderBy: { createdAt: 'asc' },
      take: 50,
      select: { id: true },
    });
    for (const { id } of missed) await this.dispatch(id).catch((e: Error) => this.logger.error(`Reprise de ${id} : ${e.message}`));
  }

  /** Peut être rejoué sans risque : les clés de déduplication empêchent tout doublon. */
  async dispatch(historyId: string) {
    const change = await this.prisma.orderStatusHistory.findUnique({
      where: { id: historyId },
      include: { order: { include: { items: true } } },
    });
    if (!change || change.dispatchedAt) return;
    const { order, toStatus } = change;
    const copy = ORDER_COPY[toStatus];
    const key = `order:${order.id}:${toStatus}`;
    const customerPath = order.userId ? `/compte/commandes/${order.number}` : '/suivi-commande';

    if (order.userId) {
      await this.notifications.notify([
        { userId: order.userId, type: 'ORDER_STATUS', title: copy.notification, message: `Commande ${order.number}. ${copy.text}`, link: customerPath, dedupeKey: key },
      ]);
    }
    await this.emails.enqueue({
      dedupeKey: key,
      type: copy.emailType,
      to: order.email,
      subject: copy.subject(order.number),
      content: orderEmail(order, toStatus, `${this.config.get('FRONTEND_URL')}${customerPath}`, change.note),
    });

    if (toStatus === 'PENDING') {
      const summary = `${order.firstName} ${order.lastName}, ${order.governorate}, ${displayMoney(order.total)}`;
      await this.notifications.notifyAdmins({
        type: 'NEW_ORDER',
        title: `Nouvelle commande ${order.number}`,
        message: summary,
        link: `/admin/commandes/${order.id}`,
        dedupeKey: `${key}:admin`,
      });
      const { adminAlertEmail } = await this.settings.get();
      if (adminAlertEmail) {
        await this.emails.enqueue({
          dedupeKey: `${key}:admin`,
          type: 'ADMIN_NEW_ORDER',
          to: adminAlertEmail,
          subject: `Nouvelle commande ${order.number}`,
          content: {
            title: `Nouvelle commande ${order.number}`,
            paragraphs: [summary, `Téléphone : ${order.phone}`],
            button: { label: 'Traiter la commande', url: `${this.config.get('FRONTEND_URL')}/admin/commandes/${order.id}` },
          },
        });
      }
    }
    await this.prisma.orderStatusHistory.update({ where: { id: historyId }, data: { dispatchedAt: new Date() } });
  }

  @OnEvent(Events.CommunityReported)
  async onReport({ reportId }: CommunityReportedEvent) {
    const report = await this.prisma.communityReport.findUnique({ where: { id: reportId }, include: { post: true } });
    if (!report) return;
    await this.notifications.notifyAdmins({
      type: 'COMMUNITY_REPORT',
      title: 'Publication signalée',
      message: `« ${report.post.title} »`,
      link: '/admin/communaute?onglet=signalements',
      dedupeKey: `report:${report.id}`,
    });
  }
}
