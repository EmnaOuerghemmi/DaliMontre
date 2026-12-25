import { Body, Controller, Get, HttpCode, Module, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, Public, Roles } from '../../common/decorators/auth.decorators';
import { UuidPipe } from '../../common/pipes/uuid.pipe';
import type { AppRequest, AuthUser } from '../../common/types/auth-user';
import { cartOwner } from '../cart/cart.module';
import { SettingsModule } from '../settings/settings.module';
import { AdminOrdersQueryDto, ChangeStatusDto, CreateOrderDto, MyOrdersQueryDto, TrackOrderDto } from './orders.dto';
import { OrdersService } from './orders.service';

@ApiTags('Commandes')
@Controller()
class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  /** Les articles viennent du panier enregistré côté serveur, pas du corps de la requête. */
  @Post('orders')
  @Public()
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  create(@Req() req: AppRequest, @Body() dto: CreateOrderDto) {
    return this.orders.create(cartOwner(req), dto);
  }

  @Post('orders/track')
  @Public()
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  track(@Body() dto: TrackOrderDto) {
    return this.orders.track(dto.number, dto.email);
  }

  @Get('me/orders')
  listMine(@CurrentUser() user: AuthUser, @Query() page: MyOrdersQueryDto) {
    return this.orders.listMine(user.id, page);
  }

  @Get('me/orders/:number')
  getMine(@CurrentUser() user: AuthUser, @Param('number') number: string) {
    return this.orders.getMine(user.id, number);
  }
}

@ApiTags('Admin : commandes')
@Roles('ADMIN')
@Controller('admin/orders')
class AdminOrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  list(@Query() query: AdminOrdersQueryDto) {
    return this.orders.listForAdmin(query);
  }

  @Get(':id')
  get(@Param('id', UuidPipe) id: string) {
    return this.orders.getForAdmin(id);
  }

  @Patch(':id/status')
  changeStatus(@Param('id', UuidPipe) id: string, @Body() dto: ChangeStatusDto, @CurrentUser() user: AuthUser) {
    return this.orders.changeStatus(id, dto.status, dto.note, user.id);
  }
}

@Module({
  imports: [SettingsModule],
  controllers: [OrdersController, AdminOrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
