import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { ValidationError } from '../../../../shared/domain/domain-error';
import {
  FILE_STORAGE,
  IFileStorage,
  UploadFileResult,
} from '../ports/file-storage.port';

export interface UploadedImageInput {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
}

const ALLOWED_MIME_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

@Injectable()
export class UploadImageUseCase {
  constructor(
    @Inject(FILE_STORAGE)
    private readonly fileStorage: IFileStorage,
  ) {}

  async execute(
    file: UploadedImageInput | undefined,
    folder = 'raffles',
  ): Promise<UploadFileResult> {
    if (!file || !file.buffer || file.size === 0) {
      throw new ValidationError(
        'Nenhum arquivo de imagem enviado.',
        'MISSING_IMAGE_FILE',
      );
    }

    const extension = ALLOWED_MIME_TYPES[file.mimetype.toLowerCase()];
    if (!extension) {
      throw new ValidationError(
        'Formato inválido. Envie uma imagem JPG, PNG, WEBP ou GIF.',
        'INVALID_IMAGE_TYPE',
      );
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      throw new ValidationError(
        'A imagem excede o limite máximo de 5 MB.',
        'IMAGE_TOO_LARGE',
      );
    }

    const safeFolder = folder.replace(/[^a-z0-9-_]/gi, '').toLowerCase() || 'raffles';
    const key = `${safeFolder}/${Date.now()}-${randomUUID()}.${extension}`;

    return this.fileStorage.upload({
      key,
      buffer: file.buffer,
      mimeType: file.mimetype,
    });
  }
}
