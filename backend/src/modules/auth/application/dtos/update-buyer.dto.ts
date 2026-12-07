import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class UpdateBuyerDto {
  @ApiPropertyOptional({ example: 'Maria Silva' })
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'O nome deve ter pelo menos 2 caracteres.' })
  @MaxLength(120, { message: 'O nome pode ter no máximo 120 caracteres.' })
  name?: string;

  @ApiPropertyOptional({ example: '(11) 98888-7777' })
  @IsOptional()
  @IsString()
  @MinLength(10, {
    message: 'Telefone/WhatsApp inválido. Informe DDD + número.',
  })
  @MaxLength(20)
  phone?: string;

  @ApiPropertyOptional({ example: 'maria@exemplo.com' })
  @IsOptional()
  @ValidateIf(
    (_, value) => value !== '' && value !== null && value !== undefined,
  )
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  @MaxLength(180)
  email?: string;
}
