import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { RaffleStatus } from '../../domain/enums/raffle-status.enum';

export class CreateRafflePackageDto {
  @ApiProperty({ example: 'Combo 10 Cotas' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @ApiProperty({ example: 10 })
  @IsInt()
  @Min(2)
  quantity!: number;

  @ApiProperty({ example: 80.0, description: 'Preço total do pacote em reais' })
  @IsNumber()
  @Min(0.01)
  totalPriceReais!: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isPopular?: boolean;
}

export class CreateRaffleDto {
  @ApiProperty({ example: 'iPhone 16 Pro Max 256GB' })
  @IsString()
  @MinLength(3)
  @MaxLength(150)
  title!: string;

  @ApiPropertyOptional({ example: 'iphone-16-pro-max-256gb' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  slug?: string;

  @ApiProperty({
    example: 'Participe da rifa oficial! Sorteio pela Loteria Federal.',
  })
  @IsString()
  @MinLength(10)
  description!: string;

  @ApiProperty({
    example: '1x iPhone 16 Pro Max 256GB lacrado + Nota Fiscal ou R$ 8.500 no PIX',
  })
  @IsString()
  @MinLength(5)
  prizeDescription!: string;

  @ApiPropertyOptional({
    example: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=900',
  })
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @ApiProperty({ example: 10.0, description: 'Preço unitário da cota em reais' })
  @IsNumber()
  @Min(0.01)
  ticketPriceReais!: number;

  @ApiProperty({ example: 200 })
  @IsInt()
  @Min(10)
  @Max(100000)
  totalTickets!: number;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  minTicketsPerOrder?: number;

  @ApiPropertyOptional({ example: 50 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(500)
  maxTicketsPerOrder?: number;

  @ApiPropertyOptional({ enum: RaffleStatus, default: RaffleStatus.ACTIVE })
  @IsOptional()
  @IsEnum(RaffleStatus)
  status?: RaffleStatus;

  @ApiPropertyOptional({ example: '2026-12-30T20:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  drawDate?: string;

  @ApiPropertyOptional({ type: [CreateRafflePackageDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateRafflePackageDto)
  packages?: CreateRafflePackageDto[];
}
