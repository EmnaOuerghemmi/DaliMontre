import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { v } from '../../common/validation';

export class UpdateSettingsDto extends createZodDto(
  z.object({
    storeName: v.text(60),
    logoPublicId: v.optionalText(200),
    email: z.union([z.literal(''), v.email]).nullish().transform((x) => x || null),
    phone: v.optionalText(30),
    address: v.optionalText(300),
    legalName: v.optionalText(150),
    taxId: v.optionalText(50),
    tradeRegister: v.optionalText(50),
    facebookUrl: v.optionalUrl,
    instagramUrl: v.optionalUrl,
    tiktokUrl: v.optionalUrl,
    heroTitle: v.text(80),
    heroText: v.text(240),
    heroImagePublicId: v.optionalText(200),
    shippingFee: v.money,
    freeShippingThreshold: z.union([z.literal('').transform(() => null), z.null(), v.money]),
    deliveryInfo: v.text(500),
    newsletterEnabled: z.boolean(),
    newsletterText: v.text(200),
    emailsEnabled: z.boolean(),
    emailFromName: v.text(60),
    emailReplyTo: z.union([z.literal(''), v.email]).nullish().transform((x) => x || null),
    adminAlertEmail: z.union([z.literal(''), v.email]).nullish().transform((x) => x || null),
  }),
) {}
