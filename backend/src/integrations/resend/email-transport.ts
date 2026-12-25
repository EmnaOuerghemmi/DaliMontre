import { Injectable } from '@nestjs/common';
import { Resend } from 'resend';
import { AppConfig } from '../../config/app-config';

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  fromName: string;
  replyTo: string | null;
  idempotencyKey: string;
}

@Injectable()
export class EmailTransport {
  private readonly client?: Resend;

  constructor(private readonly config: AppConfig) {
    const key = config.get('RESEND_API_KEY');
    if (key && config.get('EMAIL_FROM')) this.client = new Resend(key);
  }

  get isConfigured() {
    return !!this.client;
  }

  /** Renvoie l'identifiant Resend. Lève une erreur si le message n'a pas été accepté. */
  async send(email: OutgoingEmail): Promise<string> {
    if (!this.client) throw new Error('Resend non configuré');
    const fromName = email.fromName.replace(/["<>\r\n]/g, '');
    const { data, error } = await this.client.emails.send(
      {
        from: `"${fromName}" <${this.config.get('EMAIL_FROM')}>`,
        to: email.to,
        subject: email.subject,
        html: email.html,
        ...(email.replyTo && { replyTo: email.replyTo }),
      },
      { idempotencyKey: email.idempotencyKey },
    );
    if (error || !data) throw new Error(error?.message ?? 'Réponse vide de Resend');
    return data.id;
  }
}
