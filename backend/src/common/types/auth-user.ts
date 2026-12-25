import type { RoleName } from '@prisma/client';
import type { Request } from 'express';

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: RoleName;
}

export type AppRequest = Request & { user?: AuthUser };
