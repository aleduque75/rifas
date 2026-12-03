import { Injectable } from '@nestjs/common';
import * as QRCode from 'qrcode';
import {
  GeneratedPixOutput,
  GeneratePixInput,
  IPixGenerator,
} from '../../application/ports/pix-generator.port';

@Injectable()
export class StaticPixBrCodeAdapter implements IPixGenerator {
  private static formatField(id: string, value: string): string {
    const length = String(value.length).padStart(2, '0');
    return `${id}${length}${value}`;
  }

  private static sanitizeAscii(input: string, maxLength: number): string {
    return input
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9 ]/g, '')
      .trim()
      .toUpperCase()
      .slice(0, maxLength);
  }

  /**
   * Computes CRC16-CCITT (polynomial 0x1021, initial value 0xFFFF) per EMVCo / BACEN BR Code spec.
   */
  public static computeCrc16(payload: string): string {
    let crc = 0xffff;
    for (let i = 0; i < payload.length; i++) {
      crc ^= payload.charCodeAt(i) << 8;
      for (let bit = 0; bit < 8; bit++) {
        if ((crc & 0x8000) !== 0) {
          crc = ((crc << 1) ^ 0x1021) & 0xffff;
        } else {
          crc = (crc << 1) & 0xffff;
        }
      }
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }

  public buildBrCodePayload(input: GeneratePixInput): string {
    const pixKey = input.pixKey.trim();
    const merchantName =
      StaticPixBrCodeAdapter.sanitizeAscii(input.merchantName, 25) || 'RIFAS';
    const merchantCity =
      StaticPixBrCodeAdapter.sanitizeAscii(input.merchantCity, 15) || 'BRASIL';
    const txId =
      input.txId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 25) || '***';

    const guiField = StaticPixBrCodeAdapter.formatField('00', 'br.gov.bcb.pix');
    const keyField = StaticPixBrCodeAdapter.formatField('01', pixKey);
    const merchantAccountInfo = StaticPixBrCodeAdapter.formatField(
      '26',
      `${guiField}${keyField}`,
    );

    const amountStr = (input.amountCents / 100).toFixed(2);
    const additionalData = StaticPixBrCodeAdapter.formatField(
      '62',
      StaticPixBrCodeAdapter.formatField('05', txId),
    );

    const payloadWithoutCrc = [
      StaticPixBrCodeAdapter.formatField('00', '01'),
      merchantAccountInfo,
      StaticPixBrCodeAdapter.formatField('52', '0000'),
      StaticPixBrCodeAdapter.formatField('53', '986'),
      input.amountCents > 0
        ? StaticPixBrCodeAdapter.formatField('54', amountStr)
        : '',
      StaticPixBrCodeAdapter.formatField('58', 'BR'),
      StaticPixBrCodeAdapter.formatField('59', merchantName),
      StaticPixBrCodeAdapter.formatField('60', merchantCity),
      additionalData,
      '6304',
    ].join('');

    const crc = StaticPixBrCodeAdapter.computeCrc16(payloadWithoutCrc);
    return `${payloadWithoutCrc}${crc}`;
  }

  async generate(input: GeneratePixInput): Promise<GeneratedPixOutput> {
    const payload = this.buildBrCodePayload(input);
    const qrCodeDataUrl = await this.toQrCodeDataUrl(payload);
    const txId =
      input.txId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 25) || '***';

    return {
      payload,
      qrCodeDataUrl,
      txId,
    };
  }

  async toQrCodeDataUrl(payload: string): Promise<string> {
    return QRCode.toDataURL(payload, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 320,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    });
  }
}
