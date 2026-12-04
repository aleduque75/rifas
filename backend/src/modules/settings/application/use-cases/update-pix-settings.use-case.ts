import { Inject, Injectable } from '@nestjs/common';
import { PixSettings } from '../../domain/entities/pix-settings.entity';
import { PixKey } from '../../domain/value-objects/pix-key.vo';
import {
  IPixSettingsRepository,
  PIX_SETTINGS_REPOSITORY,
} from '../../domain/repositories/pix-settings.repository.interface';
import {
  PixSettingsResponseDto,
  UpdatePixSettingsDto,
} from '../dtos/update-pix-settings.dto';
import { PixSettingsMapper } from '../../infrastructure/mappers/pix-settings.mapper';

@Injectable()
export class UpdatePixSettingsUseCase {
  constructor(
    @Inject(PIX_SETTINGS_REPOSITORY)
    private readonly repository: IPixSettingsRepository,
  ) {}

  async execute(dto: UpdatePixSettingsDto): Promise<PixSettingsResponseDto> {
    const entity = PixSettings.create({
      pixKey: PixKey.create(dto.pixKey),
      merchantName: dto.merchantName,
      merchantCity: dto.merchantCity,
      expirationMinutes: dto.expirationMinutes,
      whatsappSupport: dto.whatsappSupport ?? null,
      paymentInstructions: dto.paymentInstructions ?? null,
      telegramBotToken: dto.telegramBotToken ?? null,
      telegramAdminChatId: dto.telegramAdminChatId ?? null,
    });

    const saved = await this.repository.save(entity);
    return PixSettingsMapper.toResponseDto(saved);
  }
}
