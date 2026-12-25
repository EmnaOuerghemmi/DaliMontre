import { Controller, Delete, Get, Header, HttpCode, Module, Param, Post, Query, Sse } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { createZodDto } from 'nestjs-zod';
import { CurrentUser } from '../../common/decorators/auth.decorators';
import { paginationSchema } from '../../common/pagination';
import { UuidPipe } from '../../common/pipes/uuid.pipe';
import type { AuthUser } from '../../common/types/auth-user';
import { EmailsModule } from '../emails/emails.module';
import { SettingsModule } from '../settings/settings.module';
import { NotificationsService } from './notifications.service';
import { OrderEventsListener } from './order-events.listener';

class PageDto extends createZodDto(paginationSchema) {}

@ApiTags('Notifications')
@Controller('notifications')
class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() page: PageDto) {
    return this.notifications.list(user.id, page);
  }

  // no-transform empêche un proxy de compresser le flux, ce qui retarderait les messages.
  @Sse('stream')
  @SkipThrottle()
  @Header('Cache-Control', 'no-cache, no-transform')
  @Header('X-Accel-Buffering', 'no')
  stream(@CurrentUser() user: AuthUser) {
    return this.notifications.stream(user.id);
  }

  @Post('read-all')
  @HttpCode(204)
  async markAllRead(@CurrentUser() user: AuthUser) {
    await this.notifications.markAllRead(user.id);
  }

  @Post(':id/read')
  @HttpCode(204)
  async markRead(@CurrentUser() user: AuthUser, @Param('id', UuidPipe) id: string) {
    await this.notifications.markRead(user.id, id);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthUser, @Param('id', UuidPipe) id: string) {
    await this.notifications.remove(user.id, id);
  }
}

@Module({
  imports: [EmailsModule, SettingsModule],
  controllers: [NotificationsController],
  providers: [NotificationsService, OrderEventsListener],
  exports: [OrderEventsListener],
})
export class NotificationsModule {}
