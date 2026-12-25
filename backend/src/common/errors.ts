import { HttpException, HttpStatus } from '@nestjs/common';

/** Erreur métier avec un code stable, exploitable par le frontend. */
export class AppError extends HttpException {
  constructor(
    status: HttpStatus,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super({ code, message, details }, status);
  }
}

export const notFound = (what: string) => new AppError(HttpStatus.NOT_FOUND, 'NOT_FOUND', `${what} introuvable.`);
export const conflict = (code: string, message: string, details?: unknown) =>
  new AppError(HttpStatus.CONFLICT, code, message, details);
export const forbidden = (message = "Vous n'avez pas accès à cette ressource.") =>
  new AppError(HttpStatus.FORBIDDEN, 'FORBIDDEN', message);
export const unauthorized = (code = 'UNAUTHORIZED', message = 'Connectez-vous pour continuer.') =>
  new AppError(HttpStatus.UNAUTHORIZED, code, message);
export const badRequest = (code: string, message: string, details?: unknown) =>
  new AppError(HttpStatus.BAD_REQUEST, code, message, details);
