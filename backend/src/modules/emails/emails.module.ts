import { Controller, Get, HttpCode, Module, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { EmailStatus } from '@prisma/client';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { Roles } from '../../common/decorators/auth.decorators';
import { paginationSchema } from '../../common/pagination';
import { UuidPipe } from '../../common/pipes/uuid.pipe';
import { EmailTransport } from '../../integrations/resend/email-transport';
import { SettingsModule } from '../settings/settings.module';
import { AccountEmailsListener } from './account-emails.listener';
import { EmailsService } from './emails.service';

class EmailQueryDto extends createZodDto(paginationSchema.extend({ status: z.enum(EmailStatus).optional() })) {}

@ApiTags('Admin : emails')
@Roles('ADMIN')
@Controller('admin/emails')
class AdminEmailsController {
  constructor(private readonly emails: EmailsService) {}

  @Get()
  list(@Query() { status, ...page }: EmailQueryDto) {
    return this.emails.list(page, status);
  }

  @Post(':id/retry')
  @HttpCode(200)
  retry(@Param('id', UuidPipe) id: string) {
    return this.emails.retry(id);
  }
}

@Module({
  imports: [SettingsModule],
  controllers: [AdminEmailsController],
  providers: [EmailsService, EmailTransport, AccountEmailsListener],
  exports: [EmailsService],
})
export class EmailsModule {}
