import { ApiPropertyOptional } from '@nestjs/swagger';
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
import { CreateRafflePackageDto } from './create-raffle.dto';

export class UpdateRaffleDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(150)
  title?: string;

  @ApiPropertyOptional({ example: 'minha-nova-rifa' })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(80)
  slug?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(10)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(5)
  prizeDescription?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  imageUrl?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0.01)
  ticketPriceReais?: number;

  @ApiPropertyOptional({ example: 50 })
  @IsOptional()
  @IsInt()
  @Min(10)
  @Max(100000)
  totalTickets?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  minTicketsPerOrder?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(500)
  maxTicketsPerOrder?: number;

  @ApiPropertyOptional({ enum: RaffleStatus })
  @IsOptional()
  @IsEnum(RaffleStatus)
  status?: RaffleStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  drawDate?: string | null;

  @ApiPropertyOptional({ type: [CreateRafflePackageDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateRafflePackageDto)
  packages?: CreateRafflePackageDto[];
}

export class DrawWinnerDto {
  @ApiPropertyOptional({
    description:
      'Número específico sorteado (ex: Loteria Federal). Se omitido, realiza sorteio criptográfico aleatório entre cotas pagas.',
    example: 42,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  winningNumber?: number;
}

export class ResetRaffleDto {
  @ApiPropertyOptional({
    description:
      'Se verdadeiro (padrão), ativa a rifa imediatamente após zerar para colocá-la para rodar.',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  activateImmediately?: boolean;
}
