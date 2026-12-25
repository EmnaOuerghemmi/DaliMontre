import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { v } from '../../common/validation';

const optionalPhone = z.union([z.literal('').transform(() => null), z.null(), v.phone]).optional();

export class RegisterDto extends createZodDto(
  z.object({ firstName: v.text(80), lastName: v.text(80), email: v.email, phone: optionalPhone, password: v.password }),
) {}
export class LoginDto extends createZodDto(z.object({ email: v.email, password: z.string().min(1).max(128) })) {}
export class ForgotPasswordDto extends createZodDto(z.object({ email: v.email })) {}
export class ResetPasswordDto extends createZodDto(z.object({ token: z.string().min(20).max(200), password: v.password })) {}
export class ChangePasswordDto extends createZodDto(
  z.object({ currentPassword: z.string().min(1).max(128), newPassword: v.password }),
) {}
export class UpdateProfileDto extends createZodDto(
  z.object({ firstName: v.text(80), lastName: v.text(80), phone: optionalPhone }),
) {}
