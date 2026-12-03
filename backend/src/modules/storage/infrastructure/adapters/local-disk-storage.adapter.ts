import { mkdir, writeFile } from 'fs/promises';
import * as path from 'path';
import {
  IFileStorage,
  UploadFileInput,
  UploadFileResult,
} from '../../application/ports/file-storage.port';

export class LocalDiskStorageAdapter implements IFileStorage {
  private readonly baseDir: string;
  private readonly publicBaseUrl: string;

  constructor(publicBaseUrl: string) {
    this.baseDir = path.join(process.cwd(), 'uploads');
    this.publicBaseUrl = publicBaseUrl.replace(/\/+$/, '');
  }

  async upload(input: UploadFileInput): Promise<UploadFileResult> {
    const targetPath = path.join(this.baseDir, input.key);
    await mkdir(path.dirname(targetPath), { recursive: true });
    await writeFile(targetPath, input.buffer);

    return {
      key: input.key,
      url: `${this.publicBaseUrl}/uploads/${input.key}`,
      provider: 'local',
    };
  }
}
