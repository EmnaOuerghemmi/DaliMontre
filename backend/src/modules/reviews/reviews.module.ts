import { Body, Controller, Delete, Get, HttpCode, Module, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser, Public, Roles } from '../../common/decorators/auth.decorators';
import { UuidPipe } from '../../common/pipes/uuid.pipe';
import type { AuthUser } from '../../common/types/auth-user';
import { AdminReviewsQueryDto, HiddenDto, ReviewDto, ReviewsQueryDto } from './reviews.dto';
import { ReviewsService } from './reviews.service';

@ApiTags('Avis')
@Controller()
class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get('reviews/highlights')
  @Public()
  highlights() {
    return this.reviews.highlights();
  }

  @Get('products/:slug/reviews')
  @Public()
  list(@Param('slug') slug: string, @Query() query: ReviewsQueryDto) {
    return this.reviews.list(slug, query);
  }

  @Get('products/:slug/reviews/mine')
  mine(@CurrentUser() user: AuthUser, @Param('slug') slug: string) {
    return this.reviews.mine(user.id, slug);
  }

  @Post('products/:slug/reviews')
  create(@CurrentUser() user: AuthUser, @Param('slug') slug: string, @Body() dto: ReviewDto) {
    return this.reviews.create(user.id, slug, dto);
  }

  @Put('reviews/:id')
  @HttpCode(204)
  async update(@CurrentUser() user: AuthUser, @Param('id', UuidPipe) id: string, @Body() dto: ReviewDto) {
    await this.reviews.update(user.id, id, dto);
  }

  @Delete('reviews/:id')
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthUser, @Param('id', UuidPipe) id: string) {
    await this.reviews.remove(user.id, id);
  }
}

@ApiTags('Admin : avis')
@Roles('ADMIN')
@Controller('admin/reviews')
class AdminReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  list(@Query() query: AdminReviewsQueryDto) {
    return this.reviews.listForAdmin(query);
  }

  @Patch(':id')
  @HttpCode(204)
  async setHidden(@Param('id', UuidPipe) id: string, @Body() dto: HiddenDto) {
    await this.reviews.setHidden(id, dto.isHidden);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', UuidPipe) id: string) {
    await this.reviews.removeAsAdmin(id);
  }
}

@Module({ controllers: [ReviewsController, AdminReviewsController], providers: [ReviewsService] })
export class ReviewsModule {}
