import { ReportReason } from '@prisma/client';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { paginationSchema } from '../../common/pagination';
import { v } from '../../common/validation';

export class PostDto extends createZodDto(
  z.object({
    title: v.text(120, 3),
    content: v.text(5000, 3),
    imagePublicIds: z.array(z.string().max(200)).max(4, '4 images au maximum.').default([]),
  }),
) {}
export class PostsQueryDto extends createZodDto(
  paginationSchema.extend({ limit: z.coerce.number().int().min(1).max(30).default(10), authorId: z.uuid().optional() }),
) {}
export class CommentDto extends createZodDto(z.object({ content: v.text(1000) })) {}
export class PageDto extends createZodDto(paginationSchema) {}
export class ReportDto extends createZodDto(z.object({ reason: z.enum(ReportReason), details: v.optionalText(500) })) {}

export class AdminPostsQueryDto extends createZodDto(
  paginationSchema.extend({ q: z.string().trim().max(100).optional(), hidden: z.stringbool().optional() }),
) {}
export class AdminReportsQueryDto extends createZodDto(
  paginationSchema.extend({ status: z.enum(['PENDING', 'RESOLVED', 'DISMISSED']).optional() }),
) {}
export class HandleReportDto extends createZodDto(
  /** HIDE masque la publication et clôt tous ses signalements ; DISMISS classe seulement celui-ci. */
  z.object({ action: z.enum(['HIDE', 'DISMISS']) }),
) {}
