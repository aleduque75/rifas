import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../infrastructure/database/prisma.service';
import { IPixSettingsRepository } from '../../domain/repositories/pix-settings.repository.interface';
import { PixSettings } from '../../domain/entities/pix-settings.entity';
import { PixSettingsMapper } from '../mappers/pix-settings.mapper';

@Injectable()
export class PrismaPixSettingsRepository implements IPixSettingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<PixSettings | null> {
    const raw = await this.prisma.pixSettings.findUnique({
      where: { id: 'default' },
    });
    return raw ? PixSettingsMapper.toDomain(raw) : null;
  }

  async save(settings: PixSettings): Promise<PixSettings> {
    const data = PixSettingsMapper.toPersistence(settings);
    const saved = await this.prisma.pixSettings.upsert({
      where: { id: 'default' },
      update: {
        pixKey: data.pixKey,
        merchantName: data.merchantName,
        merchantCity: data.merchantCity,
        expirationMinutes: data.expirationMinutes,
        whatsappSupport: data.whatsappSupport,
        paymentInstructions: data.paymentInstructions,
        telegramBotToken: data.telegramBotToken,
        telegramAdminChatId: data.telegramAdminChatId,
      },
      create: data,
    });
    return PixSettingsMapper.toDomain(saved);
  }
}
