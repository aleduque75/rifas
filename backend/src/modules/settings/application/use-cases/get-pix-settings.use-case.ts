import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PixSettings } from '../../domain/entities/pix-settings.entity';
import { PixKey } from '../../domain/value-objects/pix-key.vo';
import {
  IPixSettingsRepository,
  PIX_SETTINGS_REPOSITORY,
} from '../../domain/repositories/pix-settings.repository.interface';

@Injectable()
export class GetPixSettingsUseCase {
  constructor(
    @Inject(PIX_SETTINGS_REPOSITORY)
    private readonly repository: IPixSettingsRepository,
    private readonly configService: ConfigService,
  ) {}

  async execute(): Promise<PixSettings> {
    const existing = await this.repository.get();
    if (existing) {
      return existing;
    }

    const fallback = PixSettings.create({
      pixKey: PixKey.create(
        this.configService.get<string>('PIX_KEY') || '11999999999',
      ),
      merchantName:
        this.configService.get<string>('PIX_MERCHANT_NAME') ||
        'RIFAS PREMIADAS',
      merchantCity:
        this.configService.get<string>('PIX_MERCHANT_CITY') || 'SAO PAULO',
      expirationMinutes: Number(
        this.configService.get<string>('PIX_EXPIRATION_MINUTES') || 30,
      ),
      whatsappSupport:
        this.configService.get<string>('PIX_WHATSAPP_SUPPORT') || null,
      paymentInstructions:
        'Faça o pagamento via PIX Copia e Cola ou QR Code e aguarde a aprovação do administrador. Em caso de dúvida, envie o comprovante no WhatsApp.',
      telegramBotToken:
        this.configService.get<string>('TELEGRAM_BOT_TOKEN') || null,
      telegramAdminChatId:
        this.configService.get<string>('TELEGRAM_ADMIN_CHAT_ID') || null,
    });

    return this.repository.save(fallback);
  }
}
