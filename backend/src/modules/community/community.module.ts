import { Body, Controller, Delete, Get, HttpCode, Module, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, Public, Roles } from '../../common/decorators/auth.decorators';
import { UuidPipe } from '../../common/pipes/uuid.pipe';
import type { AuthUser } from '../../common/types/auth-user';
import { HiddenDto } from '../reviews/reviews.dto';
import { UploadsModule } from '../uploads/uploads.module';
import { AdminPostsQueryDto, AdminReportsQueryDto, CommentDto, HandleReportDto, PageDto, PostDto, PostsQueryDto, ReportDto } from './community.dto';
import { CommunityService } from './community.service';
import { ModerationService } from './moderation.service';

const writeLimit = Throttle({ default: { limit: 20, ttl: 60_000 } });

@ApiTags('Communauté')
@Controller('community')
class CommunityController {
  constructor(private readonly community: CommunityService) {}

  @Get('posts')
  @Public()
  list(@Query() query: PostsQueryDto, @CurrentUser() user?: AuthUser) {
    return this.community.list(query, user);
  }

  @Get('posts/:id')
  @Public()
  get(@Param('id', UuidPipe) id: string, @CurrentUser() user?: AuthUser) {
    return this.community.get(id, user);
  }

  @Get('authors/:id')
  @Public()
  author(@Param('id', UuidPipe) id: string) {
    return this.community.author(id);
  }

  @Post('posts')
  @writeLimit
  create(@CurrentUser() user: AuthUser, @Body() dto: PostDto) {
    return this.community.create(user, dto);
  }

  @Put('posts/:id')
  update(@CurrentUser() user: AuthUser, @Param('id', UuidPipe) id: string, @Body() dto: PostDto) {
    return this.community.update(user, id, dto);
  }

  @Delete('posts/:id')
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthUser, @Param('id', UuidPipe) id: string) {
    await this.community.remove(user, id);
  }

  @Put('posts/:id/like')
  like(@CurrentUser() user: AuthUser, @Param('id', UuidPipe) id: string) {
    return this.community.setLiked(user, id, true);
  }

  @Delete('posts/:id/like')
  unlike(@CurrentUser() user: AuthUser, @Param('id', UuidPipe) id: string) {
    return this.community.setLiked(user, id, false);
  }

  @Post('posts/:id/report')
  @HttpCode(204)
  @writeLimit
  async report(@CurrentUser() user: AuthUser, @Param('id', UuidPipe) id: string, @Body() dto: ReportDto) {
    await this.community.report(user, id, dto);
  }

  @Get('posts/:id/comments')
  @Public()
  comments(@Param('id', UuidPipe) id: string, @Query() page: PageDto, @CurrentUser() user?: AuthUser) {
    return this.community.listComments(id, page, user);
  }

  @Post('posts/:id/comments')
  @writeLimit
  comment(@CurrentUser() user: AuthUser, @Param('id', UuidPipe) id: string, @Body() dto: CommentDto) {
    return this.community.comment(user, id, dto.content);
  }

  @Delete('comments/:id')
  @HttpCode(204)
  async removeComment(@CurrentUser() user: AuthUser, @Param('id', UuidPipe) id: string) {
    await this.community.removeComment(user, id);
  }
}

@ApiTags('Admin : communauté')
@Roles('ADMIN')
@Controller('admin/community')
class AdminCommunityController {
  constructor(private readonly moderation: ModerationService) {}

  @Get('posts')
  posts(@Query() query: AdminPostsQueryDto) {
    return this.moderation.posts(query);
  }

  @Patch('posts/:id')
  @HttpCode(204)
  async hidePost(@Param('id', UuidPipe) id: string, @Body() dto: HiddenDto) {
    await this.moderation.setPostHidden(id, dto.isHidden);
  }

  @Delete('posts/:id')
  @HttpCode(204)
  async removePost(@Param('id', UuidPipe) id: string) {
    await this.moderation.removePost(id);
  }

  @Get('comments')
  comments(@Query() query: AdminPostsQueryDto) {
    return this.moderation.comments(query);
  }

  @Patch('comments/:id')
  @HttpCode(204)
  async hideComment(@Param('id', UuidPipe) id: string, @Body() dto: HiddenDto) {
    await this.moderation.setCommentHidden(id, dto.isHidden);
  }

  @Delete('comments/:id')
  @HttpCode(204)
  async removeComment(@Param('id', UuidPipe) id: string) {
    await this.moderation.removeComment(id);
  }

  @Get('reports')
  reports(@Query() { status, ...page }: AdminReportsQueryDto) {
    return this.moderation.reports(page, status);
  }

  @Post('reports/:id/handle')
  @HttpCode(204)
  async handle(@Param('id', UuidPipe) id: string, @Body() dto: HandleReportDto, @CurrentUser() user: AuthUser) {
    await this.moderation.handleReport(id, dto.action, user.id);
  }
}

@Module({
  imports: [UploadsModule],
  controllers: [CommunityController, AdminCommunityController],
  providers: [CommunityService, ModerationService],
})
export class CommunityModule {}
