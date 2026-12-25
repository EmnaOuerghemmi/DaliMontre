import { Body, Controller, Delete, Get, HttpCode, Module, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public, Roles } from '../../common/decorators/auth.decorators';
import { UuidPipe } from '../../common/pipes/uuid.pipe';
import { UploadsModule } from '../uploads/uploads.module';
import { CatalogService } from './catalog.service';
import { AdminProductQueryDto, CatalogQueryDto, ProductDto, PublishDto } from './product.dto';
import { ProductsService } from './products.service';

@ApiTags('Catalogue')
@Public()
@Controller('products')
class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  list(@Query() query: CatalogQueryDto) {
    return this.catalog.list(query);
  }

  @Get('price-range')
  priceRange() {
    return this.catalog.priceRange();
  }

  @Get(':slug')
  get(@Param('slug') slug: string) {
    return this.catalog.getBySlug(slug);
  }

  @Get(':slug/similar')
  similar(@Param('slug') slug: string) {
    return this.catalog.similar(slug);
  }
}

@ApiTags('Admin : produits')
@Roles('ADMIN')
@Controller('admin/products')
class AdminProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  list(@Query() query: AdminProductQueryDto) {
    return this.products.list(query);
  }

  @Get(':id')
  get(@Param('id', UuidPipe) id: string) {
    return this.products.get(id);
  }

  @Post()
  create(@Body() dto: ProductDto) {
    return this.products.create(dto);
  }

  @Put(':id')
  update(@Param('id', UuidPipe) id: string, @Body() dto: ProductDto) {
    return this.products.update(id, dto);
  }

  @Patch(':id/publication')
  publish(@Param('id', UuidPipe) id: string, @Body() dto: PublishDto) {
    return this.products.setPublished(id, dto.isPublished);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', UuidPipe) id: string) {
    await this.products.remove(id);
  }
}

@Module({
  imports: [UploadsModule],
  controllers: [CatalogController, AdminProductsController],
  providers: [CatalogService, ProductsService],
})
export class ProductsModule {}
