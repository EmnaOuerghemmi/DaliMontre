import { Controller, Module, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/auth.decorators';
import type { AuthUser } from '../../common/types/auth-user';
import { AppConfig } from '../../config/app-config';
import { CloudinaryStorage, ImageStorage, LocalStorage } from '../../integrations/cloudinary/image-storage';
import { UploadsService } from './uploads.service';

@ApiTags('Images')
@Controller('uploads')
class UploadsController {
  constructor(private readonly uploads: UploadsService) {}

  @Post()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024, files: 1 } }))
  upload(@UploadedFile() file: Express.Multer.File | undefined, @CurrentUser() user: AuthUser) {
    return this.uploads.upload(file, user);
  }
}

@Module({
  controllers: [UploadsController],
  providers: [
    UploadsService,
    {
      provide: ImageStorage,
      inject: [AppConfig],
      useFactory: (config: AppConfig) =>
        config.get('CLOUDINARY_CLOUD_NAME') && config.get('CLOUDINARY_API_KEY') && config.get('CLOUDINARY_API_SECRET')
          ? new CloudinaryStorage(config)
          : new LocalStorage(),
    },
  ],
  exports: [UploadsService],
})
export class UploadsModule {}
