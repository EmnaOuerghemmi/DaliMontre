import { Injectable } from '@nestjs/common';
import type { StoreSettings } from '@prisma/client';
import { formatMoney, formatMoneyOrNull } from '../../common/money';
import { type Db, PrismaService } from '../../prisma/prisma.service';
import { UploadsService } from '../uploads/uploads.service';
import type { UpdateSettingsDto } from './settings.dto';

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploads: UploadsService,
  ) {}

  async get(db: Db = this.prisma): Promise<StoreSettings> {
    const settings = await db.storeSettings.findUnique({ where: { id: 1 } });
    if (settings) return settings;
    // Première utilisation. createMany ignore le doublon si deux requêtes arrivent ensemble.
    await db.storeSettings.createMany({ data: [{ id: 1 }], skipDuplicates: true });
    return db.storeSettings.findUniqueOrThrow({ where: { id: 1 } });
  }

  async getPublic() {
    const { emailsEnabled: _e, emailFromName: _f, emailReplyTo: _r, adminAlertEmail: _a, logoPublicId: _l, heroImagePublicId: _h, id: _i, updatedAt: _u, ...rest } =
      await this.get();
    return this.format(rest);
  }

  async getAdmin() {
    return this.format(await this.get());
  }

  async update(dto: UpdateSettingsDto) {
    const current = await this.get();
    const { logoPublicId, heroImagePublicId, ...fields } = dto;
    const logo = await this.uploads.resolveOne(logoPublicId, { url: current.logoUrl, publicId: current.logoPublicId });
    const hero = await this.uploads.resolveOne(heroImagePublicId, { url: current.heroImageUrl, publicId: current.heroImagePublicId });
    const updated = await this.prisma.storeSettings.update({
      where: { id: 1 },
      data: { ...fields, logoUrl: logo.url, logoPublicId: logo.publicId, heroImageUrl: hero.url, heroImagePublicId: hero.publicId },
    });
    await this.uploads.release([
      current.logoPublicId !== logo.publicId ? current.logoPublicId : null,
      current.heroImagePublicId !== hero.publicId ? current.heroImagePublicId : null,
    ]);
    return this.format(updated);
  }

  private format<T extends Pick<StoreSettings, 'shippingFee' | 'freeShippingThreshold'>>(s: T) {
    return { ...s, shippingFee: formatMoney(s.shippingFee), freeShippingThreshold: formatMoneyOrNull(s.freeShippingThreshold) };
  }
}
