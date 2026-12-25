import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';
import { ZodValidationException } from 'nestjs-zod';
import type { ZodError } from 'zod';
import { AppError } from '../errors';

interface ErrorBody {
  statusCode: number;
  code: string;
  message: string;
  details?: unknown;
}

/** Donne la même forme à toutes les erreurs : { statusCode, code, message, details? }. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const body = this.toBody(exception);
    if (body.statusCode >= 500) {
      this.logger.error(exception instanceof Error ? (exception.stack ?? exception.message) : String(exception));
    }
    if (response.headersSent) {
      response.end();
      return;
    }
    response.status(body.statusCode).json(body);
  }

  private toBody(exception: unknown): ErrorBody {
    if (exception instanceof ZodValidationException) {
      const error = exception.getZodError() as ZodError;
      return {
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: 'Certains champs sont invalides.',
        details: error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      };
    }
    if (exception instanceof AppError) {
      return {
        statusCode: exception.getStatus(),
        code: exception.code,
        message: exception.message,
        ...(exception.details !== undefined && { details: exception.details }),
      };
    }
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const known: Record<number, [string, string]> = {
        401: ['UNAUTHORIZED', 'Connectez-vous pour continuer.'],
        403: ['FORBIDDEN', "Vous n'avez pas accès à cette ressource."],
        404: ['NOT_FOUND', 'Ressource introuvable.'],
        413: ['FILE_TOO_LARGE', 'Le fichier est trop volumineux.'],
        429: ['TOO_MANY_REQUESTS', 'Trop de tentatives. Réessayez dans une minute.'],
      };
      const [code, message] = known[statusCode] ?? ['HTTP_ERROR', exception.message];
      return { statusCode, code, message };
    }
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        return { statusCode: 409, code: 'ALREADY_EXISTS', message: 'Cette valeur est déjà utilisée.', details: exception.meta?.target };
      }
      if (exception.code === 'P2025') return { statusCode: 404, code: 'NOT_FOUND', message: 'Ressource introuvable.' };
      if (exception.code === 'P2003') {
        return { statusCode: 409, code: 'STILL_REFERENCED', message: "Cet élément est encore utilisé ailleurs." };
      }
    }
    return { statusCode: 500, code: 'INTERNAL_ERROR', message: 'Une erreur est survenue. Réessayez dans un instant.' };
  }
}
