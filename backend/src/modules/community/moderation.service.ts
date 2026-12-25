import { Injectable } from '@nestjs/common';
import type { Prisma, ReportStatus } from '@prisma/client';
import { conflict, notFound } from '../../common/errors';
import { paginated, type Pagination, skipTake } from '../../common/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { UploadsService } from '../uploads/uploads.service';
import type { AdminPostsQueryDto } from './community.dto';
import { imageIds } from './community.service';

const person = { select: { id: true, firstName: true, lastName: true, email: true } };

@Injectable()
export class ModerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploads: UploadsService,
  ) {}

  async posts({ page, limit, q, hidden }: AdminPostsQueryDto) {
    const match = q ? { contains: q.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const } : undefined;
    const where: Prisma.CommunityPostWhereInput = {
      isHidden: hidden,
      ...(match && { OR: [{ title: match }, { content: match }, { author: { email: match } }] }),
    };
    const [items, total] = await Promise.all([
      this.prisma.communityPost.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...skipTake({ page, limit }),
        include: { author: person, _count: { select: { likes: true, comments: true, reports: { where: { status: 'PENDING' } } } } },
      }),
      this.prisma.communityPost.count({ where }),
    ]);
    return paginated(items, total, { page, limit });
  }

  async setPostHidden(id: string, isHidden: boolean) {
    await this.prisma.communityPost.update({ where: { id }, data: { isHidden } });
  }

  async removePost(id: string) {
    const post = await this.prisma.communityPost.findUnique({ where: { id } });
    if (!post) throw notFound('Publication');
    await this.prisma.communityPost.delete({ where: { id } });
    await this.uploads.release(imageIds(post.images));
  }

  async comments({ page, limit, q, hidden }: AdminPostsQueryDto) {
    const match = q ? { contains: q.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const } : undefined;
    const where: Prisma.CommunityCommentWhereInput = { isHidden: hidden, ...(match && { OR: [{ content: match }, { author: { email: match } }] }) };
    const [items, total] = await Promise.all([
      this.prisma.communityComment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...skipTake({ page, limit }),
        include: { author: person, post: { select: { id: true, title: true } } },
      }),
      this.prisma.communityComment.count({ where }),
    ]);
    return paginated(items, total, { page, limit });
  }

  async setCommentHidden(id: string, isHidden: boolean) {
    await this.prisma.communityComment.update({ where: { id }, data: { isHidden } });
  }

  async removeComment(id: string) {
    await this.prisma.communityComment.delete({ where: { id } });
  }

  async reports(page: Pagination, status?: ReportStatus) {
    const where = { status };
    const [items, total] = await Promise.all([
      this.prisma.communityReport.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...skipTake(page),
        include: { reporter: person, handledBy: person, post: { select: { id: true, title: true, content: true, isHidden: true, author: person } } },
      }),
      this.prisma.communityReport.count({ where }),
    ]);
    return paginated(items, total, page);
  }

  async handleReport(id: string, action: 'HIDE' | 'DISMISS', adminId: string) {
    const report = await this.prisma.communityReport.findUnique({ where: { id } });
    if (!report) throw notFound('Signalement');
    if (report.status !== 'PENDING') throw conflict('ALREADY_HANDLED', 'Ce signalement est déjà traité.');
    const handled = { handledById: adminId, handledAt: new Date() };
    if (action === 'DISMISS') {
      await this.prisma.communityReport.update({ where: { id }, data: { ...handled, status: 'DISMISSED' } });
      return;
    }
    await this.prisma.$transaction([
      this.prisma.communityPost.update({ where: { id: report.postId }, data: { isHidden: true } }),
      this.prisma.communityReport.updateMany({ where: { postId: report.postId, status: 'PENDING' }, data: { ...handled, status: 'RESOLVED' } }),
    ]);
  }
}
