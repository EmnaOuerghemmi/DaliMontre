import { OrderStatus } from '@prisma/client';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { paginationSchema } from '../../common/pagination';
import { deliveryAddressShape, v } from '../../common/validation';

export class CreateOrderDto extends createZodDto(
  z.object({
    ...deliveryAddressShape,
    addressLine: v.text(200, 5),
    email: v.email,
    note: v.optionalText(500),
    paymentMethod: z.literal('CASH_ON_DELIVERY'),
    acceptTerms: z.literal(true, 'Acceptez les conditions générales de vente pour commander.'),
    saveAddress: z.boolean().default(false),
    /** Généré par le navigateur pour chaque tentative : un double clic ne crée qu'une commande. */
    idempotencyKey: z.uuid(),
    /** Total affiché au client. Il sert uniquement à détecter un changement de prix, jamais au calcul. */
    expectedTotal: z.string().regex(/^\d+\.\d{3}$/),
  }),
) {}

export class TrackOrderDto extends createZodDto(z.object({ number: z.string().trim().toUpperCase().min(5).max(30), email: v.email })) {}

export class MyOrdersQueryDto extends createZodDto(paginationSchema.extend({ limit: z.coerce.number().int().min(1).max(50).default(10) })) {}

const day = z.iso.date();
export class AdminOrdersQueryDto extends createZodDto(
  paginationSchema.extend({
    q: z.string().trim().max(100).optional(),
    status: z.enum(OrderStatus).optional(),
    userId: z.uuid().optional(),
    from: day.optional(),
    to: day.optional(),
  }),
) {}

export class ChangeStatusDto extends createZodDto(z.object({ status: z.enum(OrderStatus), note: v.optionalText(300) })) {}
