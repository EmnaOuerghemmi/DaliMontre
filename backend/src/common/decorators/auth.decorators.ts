import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { RoleName } from '@prisma/client';
import type { AppRequest } from '../types/auth-user';

export const AUTH_MODE = 'authMode';
export const ROLES = 'roles';

/** Sans décorateur, une route exige une connexion : l'oubli d'une annotation ne l'expose jamais. */
export const Public = () => SetMetadata(AUTH_MODE, 'public');
/** Route qui n'utilise jamais la session (connexion, renouvellement…), même si celle-ci a expiré. */
export const Anonymous = () => SetMetadata(AUTH_MODE, 'anonymous');
export const Roles = (...roles: RoleName[]) => SetMetadata(ROLES, roles);

/** Utilisateur connecté, ou undefined sur une route publique visitée sans compte. */
export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<AppRequest>().user,
);
