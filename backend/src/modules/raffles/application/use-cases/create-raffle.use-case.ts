import { Inject, Injectable } from '@nestjs/common';
import { ConflictError } from '../../../../shared/domain/domain-error';
import { Raffle } from '../../domain/entities/raffle.entity';
import { RafflePackage } from '../../domain/entities/raffle-package.entity';
import { Money } from '../../domain/value-objects/money.vo';
import { Slug } from '../../domain/value-objects/slug.vo';
import {
  IRaffleRepository,
  RAFFLE_REPOSITORY,
} from '../../domain/repositories/raffle.repository.interface';
import { CreateRaffleDto } from '../dtos/create-raffle.dto';
import { RaffleResponseDto } from '../dtos/raffle-response.dto';
import { RaffleMapper } from '../../infrastructure/mappers/raffle.mapper';

@Injectable()
export class CreateRaffleUseCase {
  constructor(
    @Inject(RAFFLE_REPOSITORY)
    private readonly raffleRepository: IRaffleRepository,
  ) {}

  async execute(dto: CreateRaffleDto): Promise<RaffleResponseDto> {
    const slug = dto.slug ? Slug.create(dto.slug) : Slug.fromText(dto.title);

    const existing = await this.raffleRepository.findBySlug(slug.value);
    if (existing) {
      throw new ConflictError(
        `Já existe uma rifa com o slug "${slug.value}".`,
        'RAFFLE_SLUG_EXISTS',
      );
    }

    const packages = (dto.packages ?? []).map((p) =>
      RafflePackage.create({
        name: p.name,
        quantity: p.quantity,
        totalPrice: Money.fromReais(p.totalPriceReais),
        isPopular: p.isPopular ?? false,
      }),
    );

    const raffle = Raffle.create({
      title: dto.title,
      slug,
      description: dto.description,
      prizeDescription: dto.prizeDescription,
      imageUrl: dto.imageUrl ?? null,
      ticketPrice: Money.fromReais(dto.ticketPriceReais),
      totalTickets: dto.totalTickets,
      minTicketsPerOrder: dto.minTicketsPerOrder,
      maxTicketsPerOrder: dto.maxTicketsPerOrder,
      status: dto.status,
      drawDate: dto.drawDate ? new Date(dto.drawDate) : null,
      packages,
    });

    const saved = await this.raffleRepository.save(raffle);
    return RaffleMapper.toResponseDto(saved);
  }
}
