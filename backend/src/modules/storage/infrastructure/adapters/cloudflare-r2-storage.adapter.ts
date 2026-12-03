import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import {
  IFileStorage,
  UploadFileInput,
  UploadFileResult,
} from '../../application/ports/file-storage.port';

export interface CloudflareR2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
}

export class CloudflareR2StorageAdapter implements IFileStorage {
  private readonly client: S3Client;
  private readonly bucketName: string;
  private readonly publicUrl: string;

  constructor(config: CloudflareR2Config) {
    this.bucketName = config.bucketName;
    this.publicUrl = config.publicUrl.replace(/\/+$/, '');
    this.client = new S3Client({
      region: 'auto',
      endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }

  async upload(input: UploadFileInput): Promise<UploadFileResult> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucketName,
        Key: input.key,
        Body: input.buffer,
        ContentType: input.mimeType,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );

    return {
      key: input.key,
      url: `${this.publicUrl}/${input.key}`,
      provider: 'cloudflare-r2',
    };
  }
}
