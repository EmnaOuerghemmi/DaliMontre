import { Body, Controller, Delete, Get, HttpCode, Injectable, Module, Param, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public, Roles } from '../../common/decorators/auth.decorators';
import { UuidPipe } from '../../common/pipes/uuid.pipe';
import { DeleteTaxonomyDto, TaxonomyDto, TaxonomyService } from '../../common/taxonomy/taxonomy.service';
import { PrismaService } from '../../prisma/prisma.service';
import { UploadsModule } from '../uploads/uploads.module';
import { UploadsService } from '../uploads/uploads.service';

@Injectable()
export class CategoriesService extends TaxonomyService {
  constructor(prisma: PrismaService, uploads: UploadsService) {
    super(prisma, uploads, 'category');
  }
}

@ApiTags('Catalogue')
@Public()
@Controller('categories')
class CategoriesController {
  constructor(private readonly service: CategoriesService) {}

  @Get()
  list() {
    return this.service.listPublic();
  }
}

@ApiTags('Admin : catégories')
@Roles('ADMIN')
@Controller('admin/categories')
class AdminCategoriesController {
  constructor(private readonly service: CategoriesService) {}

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
  controllers: [CategoriesController, AdminCategoriesController],
  providers: [CategoriesService],
})
export class CategoriesModule {}
