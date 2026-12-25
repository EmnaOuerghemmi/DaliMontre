import { Injectable, PipeTransform } from '@nestjs/common';
import { notFound } from '../errors';

/** Un identifiant mal formé ne désigne rien : 404 plutôt qu'une erreur PostgreSQL. */
@Injectable()
export class UuidPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value)) throw notFound('Élément');
    return value;
  }
}
