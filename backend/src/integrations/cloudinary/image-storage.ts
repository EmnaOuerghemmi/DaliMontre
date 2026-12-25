import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Injectable, Logger } from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';
import { randomToken } from '../../common/crypto';
import { AppConfig } from '../../config/app-config';

export const LOCAL_UPLOAD_DIR = resolve(process.cwd(), 'uploads');

export interface StoredImage {
  url: string;
  publicId: string;
}

/** Contrat de stockage : Cloudinary, ou disque local en développement quand Cloudinary n'est pas configuré. */
export abstract class ImageStorage {
  abstract store(data: Buffer, extension: string): Promise<StoredImage>;
  abstract remove(publicId: string): Promise<void>;
}

@Injectable()
export class CloudinaryStorage extends ImageStorage {
  constructor(private readonly config: AppConfig) {
    super();
    cloudinary.config({
      cloud_name: config.get('CLOUDINARY_CLOUD_NAME'),
      api_key: config.get('CLOUDINARY_API_KEY'),
      api_secret: config.get('CLOUDINARY_API_SECRET'),
      secure: true,
    });
  }

  store(data: Buffer): Promise<StoredImage> {
    return new Promise((ok, fail) => {
      cloudinary.uploader
        .upload_stream(
          {
            folder: this.config.get('CLOUDINARY_FOLDER'),
            resource_type: 'image',
            // Borne la taille et supprime les métadonnées (position GPS des photos).
            transformation: [{ width: 2000, height: 2000, crop: 'limit', quality: 'auto:good' }],
          },
          (error, result) => {
            if (error || !result) fail(new Error(error?.message ?? 'Réponse vide de Cloudinary'));
            else ok({ url: result.secure_url, publicId: result.public_id });
          },
        )
        .end(data);
    });
  }

  async remove(publicId: string) {
    await cloudinary.uploader.destroy(publicId);
  }
}

@Injectable()
export class LocalStorage extends ImageStorage {
  private readonly logger = new Logger(LocalStorage.name);

  constructor() {
    super();
    this.logger.warn('Cloudinary non configuré : les images sont stockées dans backend/uploads.');
  }

  async store(data: Buffer, extension: string): Promise<StoredImage> {
    await mkdir(LOCAL_UPLOAD_DIR, { recursive: true });
    const name = `${randomToken(16)}.${extension}`;
    await writeFile(join(LOCAL_UPLOAD_DIR, name), data);
    return { url: `/uploads/${name}`, publicId: `local-${name}` };
  }

  async remove(publicId: string) {
    const name = publicId.replace(/^local-/, '');
    if (/^[\w-]+\.(jpg|png|webp|avif)$/.test(name)) await unlink(join(LOCAL_UPLOAD_DIR, name));
  }
}
