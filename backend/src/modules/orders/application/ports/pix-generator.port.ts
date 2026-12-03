export const PIX_GENERATOR = Symbol('PIX_GENERATOR');

export interface GeneratePixInput {
  pixKey: string;
  merchantName: string;
  merchantCity: string;
  amountCents: number;
  txId: string;
  description?: string;
}

export interface GeneratedPixOutput {
  payload: string;
  qrCodeDataUrl: string;
  txId: string;
}

export interface IPixGenerator {
  generate(input: GeneratePixInput): Promise<GeneratedPixOutput>;
  toQrCodeDataUrl(payload: string): Promise<string>;
}
