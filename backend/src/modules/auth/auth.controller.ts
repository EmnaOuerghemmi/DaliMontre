import { Body, Controller, Get, HttpCode, Patch, Post, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { Anonymous, CurrentUser, Public } from '../../common/decorators/auth.decorators';
import type { AuthUser } from '../../common/types/auth-user';
import { CART_COOKIE, CartService } from '../cart/cart.service';
import { ChangePasswordDto, ForgotPasswordDto, LoginDto, RegisterDto, ResetPasswordDto, UpdateProfileDto } from './auth.dto';
import { AuthService } from './auth.service';
import { REFRESH_COOKIE, SessionService } from './session.service';

const strict = Throttle({ default: { limit: 10, ttl: 60_000 } });

@ApiTags('Authentification')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly carts: CartService,
  ) {}

  @Post('register')
  @Anonymous()
  @strict
  async register(@Body() dto: RegisterDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.open(await this.auth.register(dto), req, res);
  }

  @Post('login')
  @Anonymous()
  @HttpCode(200)
  @strict
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.open(await this.auth.login(dto.email, dto.password), req, res);
  }

  @Post('refresh')
  @Anonymous()
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    try {
      const { tokens, userId } = await this.sessions.rotate(req.cookies?.[REFRESH_COOKIE]);
      this.sessions.setCookies(res, tokens);
      return { user: await this.auth.getById(userId) };
    } catch (error) {
      this.sessions.clearCookies(res);
      throw error;
    }
  }

  @Post('logout')
  @Anonymous()
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.sessions.revokeByToken(req.cookies?.[REFRESH_COOKIE]);
    this.sessions.clearCookies(res);
  }

  /** `user: null` pour un visiteur : ce n'est pas une erreur. */
  @Get('me')
  @Public()
  me(@CurrentUser() user?: AuthUser) {
    return { user: user ?? null };
  }

  @Patch('me')
  async updateProfile(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return { user: await this.auth.updateProfile(user.id, dto) };
  }

  @Post('change-password')
  @HttpCode(204)
  @strict
  async changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto, @Res({ passthrough: true }) res: Response) {
    await this.auth.changePassword(user.id, dto);
    // Les autres appareils sont déconnectés, celui-ci garde une session neuve.
    this.sessions.setCookies(res, await this.sessions.create(user.id, user.role));
  }

  @Post('forgot-password')
  @Anonymous()
  @HttpCode(204)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    await this.auth.requestPasswordReset(dto.email);
  }

  @Post('reset-password')
  @Anonymous()
  @HttpCode(204)
  @strict
  async resetPassword(@Body() dto: ResetPasswordDto) {
    await this.auth.resetPassword(dto);
  }

  private async open(user: AuthUser, req: Request, res: Response) {
    this.sessions.setCookies(res, await this.sessions.create(user.id, user.role));
    const cartToken = req.cookies?.[CART_COOKIE] as string | undefined;
    if (cartToken) {
      await this.carts.mergeGuestCart(cartToken, user.id);
      res.clearCookie(CART_COOKIE, this.sessions.cookieOptions());
    }
    return { user };
  }
}
