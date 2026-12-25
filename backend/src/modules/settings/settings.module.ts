import { Body, Controller, Delete, Get, HttpCode, Module, Param, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { Public, Roles } from '../../common/decorators/auth.decorators';
import { paginationSchema } from '../../common/pagination';
import { UuidPipe } from '../../common/pipes/uuid.pipe';
import { v } from '../../common/validation';
import { UploadsModule } from '../uploads/uploads.module';
import { NewsletterService } from './newsletter.service';
import { UpdateSettingsDto } from './settings.dto';
import { SettingsService } from './settings.service';

class SubscribeDto extends createZodDto(z.object({ email: v.email })) {}
class PageDto extends createZodDto(paginationSchema) {}

@ApiTags('Boutique')
@Public()
@Controller()
class SettingsController {
  constructor(
    private readonly settings: SettingsService,
    private readonly newsletter: NewsletterService,
  ) {}

  @Get('settings')
  get() {
    return this.settings.getPublic();
  }

  @Post('newsletter')
  @HttpCode(204)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async subscribe(@Body() dto: SubscribeDto) {
    await this.newsletter.subscribe(dto.email);
  }
}

@ApiTags('Admin : paramètres')
@Roles('ADMIN')
@Controller('admin')
class AdminSettingsController {
  constructor(
    private readonly settings: SettingsService,
    private readonly newsletter: NewsletterService,
  ) {}

  @Get('settings')
  get() {
    return this.settings.getAdmin();
  }

  @Put('settings')
  update(@Body() dto: UpdateSettingsDto) {
    return this.settings.update(dto);
  }

  @Get('newsletter')
  subscribers(@Query() page: PageDto) {
    return this.newsletter.list(page);
  }

  @Delete('newsletter/:id')
  @HttpCode(204)
  async removeSubscriber(@Param('id', UuidPipe) id: string) {
    await this.newsletter.remove(id);
  }
}

@Module({
  imports: [UploadsModule],
  controllers: [SettingsController, AdminSettingsController],
  providers: [SettingsService, NewsletterService],
  exports: [SettingsService],
})
export class SettingsModule {}
