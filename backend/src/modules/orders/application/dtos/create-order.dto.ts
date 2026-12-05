import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export enum TicketSelectionMode {
  MANUAL = 'MANUAL',
  RANDOM = 'RANDOM',
}

export class CreateOrderDto {
  @ApiProperty({ description: 'ID da rifa' })
  @IsUUID()
  raffleId!: string;

  @ApiProperty({
    enum: TicketSelectionMode,
    example: TicketSelectionMode.MANUAL,
  })
  @IsEnum(TicketSelectionMode)
  selectionMode!: TicketSelectionMode;

  @ApiPropertyOptional({
    description: 'Números escolhidos manualmente (obrigatório no modo MANUAL)',
    example: [7, 14, 21],
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @IsInt({ each: true })
  @Min(1, { each: true })
  selectedNumbers?: number[];

  @ApiPropertyOptional({
    description: 'Quantidade de cotas aleatórias (obrigatório no modo RANDOM)',
    example: 10,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(500)
  quantity?: number;
}

export class QuickCreateOrderDto extends CreateOrderDto {
  @ApiProperty({ example: 'João Santos' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  buyerName!: string;

  @ApiProperty({ example: '11999998888' })
  @IsString()
  @MinLength(10)
  @MaxLength(20)
  buyerPhone!: string;

  @ApiPropertyOptional({ example: 'joao@exemplo.com' })
  @IsOptional()
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  buyerEmail?: string;
}

export class AdminOrderActionDto {
  @ApiPropertyOptional({
    example: 'PIX conferido no extrato Itaú às 14:22',
  })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({
    description:
      'Ao reativar um pedido expirado/cancelado, substitui automaticamente por números aleatórios livres apenas as cotas originais que já foram reservadas por outra pessoa.',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  replaceUnavailableTickets?: boolean;
}
