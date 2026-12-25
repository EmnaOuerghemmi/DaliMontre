import { Body, Controller, Delete, Get, HttpCode, Module, Param, Patch, Post, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { Public } from '../../common/decorators/auth.decorators';
import { UuidPipe } from '../../common/pipes/uuid.pipe';
import type { AppRequest } from '../../common/types/auth-user';
import { AppConfig } from '../../config/app-config';
import { SettingsModule } from '../settings/settings.module';
import { CART_COOKIE, type CartOwner, CartService, GUEST_CART_DAYS } from './cart.service';

const quantity = z.coerce.number().int().min(1, 'Quantité minimale : 1.').max(99);
class AddItemDto extends createZodDto(z.object({ productId: z.uuid(), variantId: z.uuid().nullish(), quantity: quantity.default(1) })) {}
class QuantityDto extends createZodDto(z.object({ quantity })) {}

/** Propriétaire du panier déduit de la requête, jamais d'un identifiant envoyé par le client. */
export function cartOwner(req: AppRequest): CartOwner | null {
  if (req.user) return { userId: req.user.id };
  const token = req.cookies?.[CART_COOKIE] as string | undefined;
  return token ? { token } : null;
}

@ApiTags('Panier')
@Public()
@Controller('cart')
class CartController {
  constructor(
    private readonly cart: CartService,
    private readonly config: AppConfig,
  ) {}

  @Get()
  view(@Req() req: AppRequest) {
    return this.cart.view(cartOwner(req));
  }

  @Post('items')
  @HttpCode(200)
  add(@Req() req: AppRequest, @Body() dto: AddItemDto, @Res({ passthrough: true }) res: Response) {
    let owner = cartOwner(req);
    if (!owner) {
      const token = this.cart.newGuestToken();
      owner = { token };
      res.cookie(CART_COOKIE, token, {
        httpOnly: true,
        secure: this.config.isProduction,
        sameSite: 'lax',
        path: '/',
        maxAge: GUEST_CART_DAYS * 86_400_000,
      });
    }
    return this.cart.add(owner, dto);
  }

  @Patch('items/:id')
  setQuantity(@Req() req: AppRequest, @Param('id', UuidPipe) id: string, @Body() dto: QuantityDto) {
    return this.cart.setQuantity(cartOwner(req) ?? { token: '' }, id, dto.quantity);
  }

  @Delete('items/:id')
  remove(@Req() req: AppRequest, @Param('id', UuidPipe) id: string) {
    return this.cart.remove(cartOwner(req) ?? { token: '' }, id);
  }
}

@Module({
  imports: [SettingsModule],
  controllers: [CartController],
  providers: [CartService],
  exports: [CartService],
})
export class CartModule {}
