import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { AppError, badRequest } from '../../common/errors';
import type { AuthUser } from '../../common/types/auth-user';
import { ImageStorage, type StoredImage } from '../../integrations/cloudinary/image-storage';
import { PrismaService } from '../../prisma/prisma.service';
import { detectImageExtension } from './image-type';

type ImageRef = { url: string | null; publicId: string | null };

@Injectable()
export class UploadsService {
  private readonly logger = new Logger(UploadsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: ImageStorage,
  ) {}

  async upload(file: Express.Multer.File | undefined, user: AuthUser): Promise<StoredImage> {
    if (!file) throw badRequest('FILE_REQUIRED', 'Choisissez une image.');
    const extension = detectImageExtension(file.buffer);
    if (!extension) throw badRequest('INVALID_IMAGE', 'Format non pris en charge. Utilisez JPG, PNG, WebP ou AVIF.');
    let stored: StoredImage;
    try {
      stored = await this.storage.store(file.buffer, extension);
    } catch (error) {
      this.logger.error(`Envoi de l'image impossible : ${(error as Error).message}`);
      throw new AppError(HttpStatus.BAD_GATEWAY, 'UPLOAD_FAILED', "L'image n'a pas pu être envoyée. Réessayez.");
    }
    await this.prisma.upload.create({ data: { ...stored, userId: user.id } });
    return stored;
  }

  /**
   * Retrouve les URL à partir des identifiants. Le client n'envoie jamais d'URL :
   * il ne peut pas faire afficher une image hébergée ailleurs.
   * `ownerId` limite aux images envoyées par cet utilisateur.
   */
  async resolve(publicIds: string[], ownerId?: string): Promise<StoredImage[]> {
    if (!publicIds.length) return [];
    const uploads = await this.prisma.upload.findMany({ where: { publicId: { in: publicIds }, ...(ownerId && { userId: ownerId }) } });
    const byId = new Map(uploads.map((u) => [u.publicId, u.url]));
    return publicIds.map((publicId) => {
      const url = byId.get(publicId);
      if (!url) throw badRequest('UNKNOWN_IMAGE', "Une des images n'existe plus. Envoyez-la à nouveau.");
      return { url, publicId };
    });
  }

  /** Variante pour un champ image unique : null l'efface, l'identifiant actuel le conserve. */
  async resolveOne(publicId: string | null | undefined, current: ImageRef): Promise<ImageRef> {
    if (!publicId) return { url: null, publicId: null };
    if (publicId === current.publicId) return current;
    return (await this.resolve([publicId]))[0]!;
  }

  /** Supprime des images devenues inutiles. Un échec laisse un fichier orphelin, sans gêner l'opération métier. */
  async release(publicIds: (string | null)[]) {
    const ids = publicIds.filter((id): id is string => !!id);
    if (!ids.length) return;
    await this.prisma.upload.deleteMany({ where: { publicId: { in: ids } } });
    for (const id of ids) {
      await this.storage.remove(id).catch((e: Error) => this.logger.warn(`Image ${id} non supprimée : ${e.message}`));
    }
  }
}
