import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FILE_STORAGE, IFileStorage } from './application/ports/file-storage.port';
import { UploadImageUseCase } from './application/use-cases/upload-image.use-case';
import { CloudflareR2StorageAdapter } from './infrastructure/adapters/cloudflare-r2-storage.adapter';
import { LocalDiskStorageAdapter } from './infrastructure/adapters/local-disk-storage.adapter';
import { AdminUploadsController } from './presentation/controllers/admin-uploads.controller';

@Module({
  controllers: [AdminUploadsController],
  providers: [
    {
      provide: FILE_STORAGE,
      inject: [ConfigService],
      useFactory: (config: ConfigService): IFileStorage => {
        const logger = new Logger('StorageModule');
        const accountId = config.get<string>('R2_ACCOUNT_ID')?.trim();
        const accessKeyId = config.get<string>('R2_ACCESS_KEY_ID')?.trim();
        const secretAccessKey = config
          .get<string>('R2_SECRET_ACCESS_KEY')
          ?.trim();
        const bucketName = config.get<string>('R2_BUCKET_NAME')?.trim();
        const publicUrl = config.get<string>('R2_PUBLIC_URL')?.trim();

        if (
          accountId &&
          accessKeyId &&
          secretAccessKey &&
          bucketName &&
          publicUrl
        ) {
          logger.log(`Storage ativo: Cloudflare R2 (bucket: ${bucketName})`);
          return new CloudflareR2StorageAdapter({
            accountId,
            accessKeyId,
            secretAccessKey,
            bucketName,
            publicUrl,
          });
        }

        const apiPublicUrl =
          config.get<string>('API_PUBLIC_URL')?.trim() ||
          `http://localhost:${config.get<string>('API_PORT') || 3333}`;

        logger.warn(
          `Variáveis R2_* não configuradas — usando armazenamento local em /uploads (${apiPublicUrl}/uploads).`,
        );
        return new LocalDiskStorageAdapter(apiPublicUrl);
      },
    },
    UploadImageUseCase,
  ],
  exports: [FILE_STORAGE, UploadImageUseCase],
})
export class StorageModule {}
