import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Events, type PasswordResetRequestedEvent, type UserRegisteredEvent } from '../../common/events';
import { AppConfig } from '../../config/app-config';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailsService } from './emails.service';

@Injectable()
export class AccountEmailsListener {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emails: EmailsService,
    private readonly config: AppConfig,
  ) {}

  @OnEvent(Events.UserRegistered)
  async welcome({ userId }: UserRegisteredEvent) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    await this.emails.enqueue({
      dedupeKey: `welcome:${userId}`,
      type: 'WELCOME',
      to: user.email,
      subject: 'Votre compte est créé',
      content: {
        title: 'Votre compte est créé',
        paragraphs: [
          `Bonjour ${user.firstName},`,
          'Vous pouvez maintenant suivre vos commandes, enregistrer vos adresses et garder vos articles préférés.',
        ],
        button: { label: 'Voir la boutique', url: `${this.config.get('FRONTEND_URL')}/catalogue` },
        footnote: "Si vous n'avez pas créé ce compte, contactez-nous.",
      },
    });
  }

  @OnEvent(Events.PasswordResetRequested)
  async passwordReset({ userId, resetId, token }: PasswordResetRequestedEvent) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    await this.emails.enqueue({
      dedupeKey: `password-reset:${resetId}`,
      type: 'PASSWORD_RESET',
      to: user.email,
      subject: 'Réinitialiser votre mot de passe',
      content: {
        title: 'Choisissez un nouveau mot de passe',
        paragraphs: [`Bonjour ${user.firstName},`, 'Ce lien est valable une heure et ne fonctionne qu’une fois.'],
        button: { label: 'Changer mon mot de passe', url: `${this.config.get('FRONTEND_URL')}/reinitialisation?token=${token}` },
        footnote: "Si vous n'avez rien demandé, ignorez ce message : votre mot de passe reste inchangé.",
      },
    });
  }
}
