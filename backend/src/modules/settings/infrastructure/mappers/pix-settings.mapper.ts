import { PixSettings as PrismaPixSettings } from '@prisma/client';
import { UniqueEntityId } from '../../../../shared/domain/unique-entity-id.vo';
import { PixSettings } from '../../domain/entities/pix-settings.entity';
import { PixKey } from '../../domain/value-objects/pix-key.vo';
import { PixSettingsResponseDto } from '../../application/dtos/update-pix-settings.dto';

export class PixSettingsMapper {
  public static toDomain(raw: PrismaPixSettings): PixSettings {
    return PixSettings.create(
      {
        pixKey: PixKey.create(raw.pixKey),
        merchantName: raw.merchantName,
        merchantCity: raw.merchantCity,
        expirationMinutes: raw.expirationMinutes,
        whatsappSupport: raw.whatsappSupport,
        paymentInstructions: raw.paymentInstructions,
        telegramBotToken: raw.telegramBotToken,
        telegramAdminChatId: raw.telegramAdminChatId,
        updatedAt: raw.updatedAt,
      },
      UniqueEntityId.create(raw.id),
    );
  }

  public static toPersistence(entity: PixSettings) {
    return {
      id: 'default',
      pixKey: entity.pixKey.value,
      merchantName: entity.merchantName,
      merchantCity: entity.merchantCity,
      expirationMinutes: entity.expirationMinutes,
      whatsappSupport: entity.whatsappSupport,
      paymentInstructions: entity.paymentInstructions,
      telegramBotToken: entity.telegramBotToken,
      telegramAdminChatId: entity.telegramAdminChatId,
    };
  }

  public static toResponseDto(
    entity: PixSettings,
    envFlags?: {
      telegramTokenFromEnv?: boolean;
      telegramChatIdFromEnv?: boolean;
    },
  ): PixSettingsResponseDto {
    return {
      pixKey: entity.pixKey.value,
      merchantName: entity.merchantName,
      merchantCity: entity.merchantCity,
      expirationMinutes: entity.expirationMinutes,
      whatsappSupport: entity.whatsappSupport,
      paymentInstructions: entity.paymentInstructions,
      telegramBotToken: entity.telegramBotToken,
      telegramAdminChatId: entity.telegramAdminChatId,
      telegramTokenFromEnv: envFlags?.telegramTokenFromEnv,
      telegramChatIdFromEnv: envFlags?.telegramChatIdFromEnv,
      updatedAt: entity.updatedAt.toISOString(),
    };
  }
}
