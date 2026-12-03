export const FILE_STORAGE = Symbol('FILE_STORAGE');

export interface UploadFileInput {
  key: string;
  buffer: Buffer;
  mimeType: string;
}

export interface UploadFileResult {
  key: string;
  url: string;
  provider: 'cloudflare-r2' | 'local';
}

export interface IFileStorage {
  upload(input: UploadFileInput): Promise<UploadFileResult>;
}
