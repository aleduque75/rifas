import { Entity } from '../../../../shared/domain/entity.base';
import { UniqueEntityId } from '../../../../shared/domain/unique-entity-id.vo';
import { ValidationError } from '../../../../shared/domain/domain-error';
import { PixKey } from '../value-objects/pix-key.vo';

export interface PixSettingsProps {
  pixKey: PixKey;
  merchantName: string;
  merchantCity: string;
  expirationMinutes: number;
  whatsappSupport: string | null;
  paymentInstructions: string | null;
  telegramBotToken: string | null;
  telegramAdminChatId: string | null;
  updatedAt: Date;
}

export class PixSettings extends Entity<PixSettingsProps> {
  private constructor(props: PixSettingsProps, id?: UniqueEntityId) {
    super(props, id);
  }

  public static create(
    params: {
      pixKey: PixKey;
      merchantName: string;
      merchantCity: string;
      expirationMinutes?: number;
      whatsappSupport?: string | null;
      paymentInstructions?: string | null;
      telegramBotToken?: string | null;
      telegramAdminChatId?: string | null;
      updatedAt?: Date;
    },
    id?: UniqueEntityId,
  ): PixSettings {
    const merchantName = params.merchantName.trim();
    const merchantCity = params.merchantCity.trim();
    const expirationMinutes = params.expirationMinutes ?? 30;

    if (merchantName.length < 2 || merchantName.length > 25) {
      throw new ValidationError(
        'Nome do recebedor PIX deve ter entre 2 e 25 caracteres (padrão BACEN).',
        'INVALID_MERCHANT_NAME',
      );
    }

    if (merchantCity.length < 2 || merchantCity.length > 15) {
      throw new ValidationError(
        'Cidade do recebedor PIX deve ter entre 2 e 15 caracteres (padrão BACEN).',
        'INVALID_MERCHANT_CITY',
      );
    }

    if (expirationMinutes < 5 || expirationMinutes > 1440) {
      throw new ValidationError(
        'O tempo de expiração da reserva deve estar entre 5 e 1440 minutos.',
        'INVALID_EXPIRATION_MINUTES',
      );
    }

    return new PixSettings(
      {
        pixKey: params.pixKey,
        merchantName,
        merchantCity,
        expirationMinutes,
        whatsappSupport: params.whatsappSupport?.trim() || null,
        paymentInstructions: params.paymentInstructions?.trim() || null,
        telegramBotToken: params.telegramBotToken?.trim() || null,
        telegramAdminChatId: params.telegramAdminChatId?.trim() || null,
        updatedAt: params.updatedAt ?? new Date(),
      },
      id ?? UniqueEntityId.create('default'),
    );
  }

  public get pixKey(): PixKey {
    return this.props.pixKey;
  }

  public get merchantName(): string {
    return this.props.merchantName;
  }

  public get merchantCity(): string {
    return this.props.merchantCity;
  }

  public get expirationMinutes(): number {
    return this.props.expirationMinutes;
  }

  public get whatsappSupport(): string | null {
    return this.props.whatsappSupport;
  }

  public get paymentInstructions(): string | null {
    return this.props.paymentInstructions;
  }

  public get telegramBotToken(): string | null {
    return this.props.telegramBotToken;
  }

  public get telegramAdminChatId(): string | null {
    return this.props.telegramAdminChatId;
  }

  public get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
