import { Body, Controller, Delete, Get, HttpCode, Injectable, Module, Param, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public, Roles } from '../../common/decorators/auth.decorators';
import { UuidPipe } from '../../common/pipes/uuid.pipe';
import { DeleteTaxonomyDto, TaxonomyDto, TaxonomyService } from '../../common/taxonomy/taxonomy.service';
import { PrismaService } from '../../prisma/prisma.service';
import { UploadsModule } from '../uploads/uploads.module';
import { UploadsService } from '../uploads/uploads.service';

@Injectable()
export class BrandsService extends TaxonomyService {
  constructor(prisma: PrismaService, uploads: UploadsService) {
    super(prisma, uploads, 'brand');
  }
}

@ApiTags('Catalogue')
@Public()
@Controller('brands')
class BrandsController {
  constructor(private readonly service: BrandsService) {}

  @Get()
  list() {
    return this.service.listPublic();
  }
}

@ApiTags('Admin : marques')
@Roles('ADMIN')
@Controller('admin/brands')
class AdminBrandsController {
  constructor(private readonly service: BrandsService) {}

  @Get()
  list() {
    return this.service.listAdmin();
  }

  @Post()
  create(@Body() dto: TaxonomyDto) {
    return this.service.create(dto);
  }

  @Put(':id')
  update(@Param('id', UuidPipe) id: string, @Body() dto: TaxonomyDto) {
    return this.service.update(id, dto);
  }

  /** `reassignTo` déplace les produits vers un autre élément avant la suppression. */
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', UuidPipe) id: string, @Query() query: DeleteTaxonomyDto) {
    await this.service.remove(id, query);
  }
}

@Module({
  imports: [UploadsModule],
  controllers: [BrandsController, AdminBrandsController],
  providers: [BrandsService],
})
export class BrandsModule {}
