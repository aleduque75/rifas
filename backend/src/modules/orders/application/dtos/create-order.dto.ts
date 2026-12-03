import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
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

export class AdminOrderActionDto {
  @ApiPropertyOptional({
    example: 'PIX conferido no extrato Itaú às 14:22',
  })
  @IsOptional()
  @IsString()
  notes?: string;
}
