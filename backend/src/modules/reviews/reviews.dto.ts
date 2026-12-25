import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { paginationSchema } from '../../common/pagination';
import { v } from '../../common/validation';

export class ReviewDto extends createZodDto(
  z.object({
    rating: z.number({ error: 'Choisissez une note.' }).int().min(1, 'Choisissez une note.').max(5),
    comment: v.text(1000, 3),
  }),
) {}

export class ReviewsQueryDto extends createZodDto(
  paginationSchema.extend({
    limit: z.coerce.number().int().min(1).max(50).default(5),
    sort: z.enum(['newest', 'best', 'worst']).default('newest'),
  }),
) {}

export class AdminReviewsQueryDto extends createZodDto(
  paginationSchema.extend({
    q: z.string().trim().max(100).optional(),
    rating: z.coerce.number().int().min(1).max(5).optional(),
    hidden: z.stringbool().optional(),
    productId: z.uuid().optional(),
  }),
) {}

export class HiddenDto extends createZodDto(z.object({ isHidden: z.boolean() })) {}
