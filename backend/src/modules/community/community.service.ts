import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Prisma } from '@prisma/client';
import { conflict, forbidden, notFound } from '../../common/errors';
import { type CommunityReportedEvent, Events } from '../../common/events';
import { paginated, type Pagination, skipTake } from '../../common/pagination';
import { publicName } from '../../common/public-name';
import type { AuthUser } from '../../common/types/auth-user';
import type { StoredImage } from '../../integrations/cloudinary/image-storage';
import { PrismaService } from '../../prisma/prisma.service';
import { UploadsService } from '../uploads/uploads.service';
import type { PostDto, PostsQueryDto, ReportDto } from './community.dto';

const include = {
  author: { select: { id: true, firstName: true, lastName: true, isActive: true } },
  _count: { select: { likes: true, comments: { where: { isHidden: false } } } },
} satisfies Prisma.CommunityPostInclude;
type PostRow = Prisma.CommunityPostGetPayload<{ include: typeof include }>;

@Injectable()
export class CommunityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploads: UploadsService,
    private readonly events: EventEmitter2,
  ) {}

  async list({ authorId, ...page }: PostsQueryDto, viewer?: AuthUser) {
    const where: Prisma.CommunityPostWhereInput = { isHidden: false, authorId };
    const [posts, total] = await Promise.all([
      this.prisma.communityPost.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], ...skipTake(page), include }),
      this.prisma.communityPost.count({ where }),
    ]);
    return paginated(await this.present(posts, viewer), total, page);
  }

  async get(id: string, viewer?: AuthUser) {
    const post = await this.prisma.communityPost.findUnique({ where: { id }, include });
    // L'auteur continue de voir sa publication masquée, avec une mention.
    if (!post || (post.isHidden && post.authorId !== viewer?.id && viewer?.role !== 'ADMIN')) throw notFound('Publication');
    return (await this.present([post], viewer))[0]!;
  }

  async author(id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, isActive: true, OR: [{ posts: { some: { isHidden: false } } }, { comments: { some: { isHidden: false } } }] },
      include: { _count: { select: { posts: { where: { isHidden: false } }, comments: { where: { isHidden: false } } } } },
    });
    if (!user) throw notFound('Membre');
    return { id, name: publicName(user), memberSince: user.createdAt, postCount: user._count.posts, commentCount: user._count.comments };
  }

  async create(user: AuthUser, { imagePublicIds, ...data }: PostDto) {
    const images = await this.uploads.resolve(imagePublicIds, user.id);
    const post = await this.prisma.communityPost.create({ data: { ...data, images: images as unknown as Prisma.JsonArray, authorId: user.id } });
    return this.get(post.id, user);
  }

  async update(user: AuthUser, id: string, { imagePublicIds, ...data }: PostDto) {
    const post = await this.ownPost(user, id);
    const images = await this.uploads.resolve(imagePublicIds, user.id);
    await this.prisma.communityPost.update({ where: { id }, data: { ...data, images: images as unknown as Prisma.JsonArray } });
    await this.uploads.release(imageIds(post.images).filter((x) => !imagePublicIds.includes(x)));
    return this.get(id, user);
  }

  async remove(user: AuthUser, id: string) {
    const post = await this.ownPost(user, id);
    await this.prisma.communityPost.delete({ where: { id } });
    await this.uploads.release(imageIds(post.images));
  }

  async setLiked(user: AuthUser, postId: string, liked: boolean) {
    await this.visiblePost(postId);
    if (liked) await this.prisma.communityLike.createMany({ data: [{ postId, userId: user.id }], skipDuplicates: true });
    else await this.prisma.communityLike.deleteMany({ where: { postId, userId: user.id } });
    return { liked, likeCount: await this.prisma.communityLike.count({ where: { postId } }) };
  }

  async listComments(postId: string, page: Pagination, viewer?: AuthUser) {
    await this.get(postId, viewer);
    const where = { postId, isHidden: false };
    const [comments, total] = await Promise.all([
      this.prisma.communityComment.findMany({ where, orderBy: { createdAt: 'asc' }, ...skipTake(page), include: { author: true } }),
      this.prisma.communityComment.count({ where }),
    ]);
    return paginated(
      comments.map((c) => ({
        id: c.id,
        content: c.content,
        createdAt: c.createdAt,
        author: { id: c.authorId, name: publicName(c.author) },
        isMine: c.authorId === viewer?.id,
      })),
      total,
      page,
    );
  }

  async comment(user: AuthUser, postId: string, content: string) {
    await this.visiblePost(postId);
    const { id } = await this.prisma.communityComment.create({ data: { postId, authorId: user.id, content } });
    return { id };
  }

  async removeComment(user: AuthUser, id: string) {
    const comment = await this.prisma.communityComment.findUnique({ where: { id } });
    if (!comment) throw notFound('Commentaire');
    if (comment.authorId !== user.id) throw forbidden('Vous ne pouvez supprimer que vos propres commentaires.');
    await this.prisma.communityComment.delete({ where: { id } });
  }

  async report(user: AuthUser, postId: string, dto: ReportDto) {
    const post = await this.visiblePost(postId);
    if (post.authorId === user.id) throw conflict('OWN_POST', 'Vous ne pouvez pas signaler votre propre publication.');
    const where = { postId_reporterId: { postId, reporterId: user.id } };
    if (await this.prisma.communityReport.findUnique({ where })) {
      throw conflict('ALREADY_REPORTED', 'Vous avez déjà signalé cette publication.');
    }
    const report = await this.prisma.communityReport.create({ data: { ...dto, postId, reporterId: user.id } });
    this.events.emit(Events.CommunityReported, { reportId: report.id } satisfies CommunityReportedEvent);
  }

  private async present(posts: PostRow[], viewer?: AuthUser) {
    const likes = viewer
      ? await this.prisma.communityLike.findMany({ where: { userId: viewer.id, postId: { in: posts.map((p) => p.id) } }, select: { postId: true } })
      : [];
    const liked = new Set(likes.map((l) => l.postId));
    return posts.map((p) => ({
      id: p.id,
      title: p.title,
      content: p.content,
      images: p.images as unknown as StoredImage[],
      isHidden: p.isHidden,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      author: { id: p.author.id, name: publicName(p.author) },
      likeCount: p._count.likes,
      commentCount: p._count.comments,
      likedByMe: liked.has(p.id),
      isMine: p.authorId === viewer?.id,
    }));
  }

  private async visiblePost(id: string) {
    const post = await this.prisma.communityPost.findFirst({ where: { id, isHidden: false } });
    if (!post) throw notFound('Publication');
    return post;
  }

  private async ownPost(user: AuthUser, id: string) {
    const post = await this.prisma.communityPost.findUnique({ where: { id } });
    if (!post) throw notFound('Publication');
    if (post.authorId !== user.id) throw forbidden('Vous ne pouvez modifier que vos propres publications.');
    return post;
  }
}

export const imageIds = (images: Prisma.JsonValue) => (images as unknown as StoredImage[]).map((i) => i.publicId);
