import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class UpdatePixSettingsDto {
  @ApiProperty({ example: '11999999999' })
  @IsString()
  @MinLength(5)
  @MaxLength(77)
  pixKey!: string;

  @ApiProperty({ example: 'RIFAS PREMIADAS' })
  @IsString()
  @MinLength(2)
  @MaxLength(25)
  merchantName!: string;

  @ApiProperty({ example: 'SAO PAULO' })
  @IsString()
  @MinLength(2)
  @MaxLength(15)
  merchantCity!: string;

  @ApiProperty({ example: 30 })
  @IsInt()
  @Min(5)
  @Max(1440)
  expirationMinutes!: number;

  @ApiPropertyOptional({ example: '5511999999999' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  whatsappSupport?: string;

  @ApiPropertyOptional({
    example: 'Após efetuar o PIX, aguarde a confirmação manual ou envie o comprovante no WhatsApp.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  paymentInstructions?: string;

  @ApiPropertyOptional({
    description: 'Token HTTP do Bot do Telegram obtido no @BotFather',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  telegramBotToken?: string;

  @ApiPropertyOptional({
    description:
      'Chat ID(s) do Telegram autorizados a receber alertas e aprovar PIX (separados por vírgula)',
    example: '123456789',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  telegramAdminChatId?: string;
}

export interface PixSettingsResponseDto {
  pixKey: string;
  merchantName: string;
  merchantCity: string;
  expirationMinutes: number;
  whatsappSupport: string | null;
  paymentInstructions: string | null;
  telegramBotToken: string | null;
  telegramAdminChatId: string | null;
  telegramTokenFromEnv?: boolean;
  telegramChatIdFromEnv?: boolean;
  updatedAt: string;
}
