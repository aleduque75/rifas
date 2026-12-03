import { Inject, Injectable } from '@nestjs/common';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../../../shared/domain/domain-error';
import { Raffle } from '../../domain/entities/raffle.entity';
import { RafflePackage } from '../../domain/entities/raffle-package.entity';
import { Money } from '../../domain/value-objects/money.vo';
import { Slug } from '../../domain/value-objects/slug.vo';
import {
  IRaffleRepository,
  RAFFLE_REPOSITORY,
} from '../../domain/repositories/raffle.repository.interface';
import { UpdateRaffleDto } from '../dtos/update-raffle.dto';
import { RaffleResponseDto } from '../dtos/raffle-response.dto';
import { RaffleMapper } from '../../infrastructure/mappers/raffle.mapper';

@Injectable()
export class UpdateRaffleUseCase {
  constructor(
    @Inject(RAFFLE_REPOSITORY)
    private readonly raffleRepository: IRaffleRepository,
  ) {}

  async execute(id: string, dto: UpdateRaffleDto): Promise<RaffleResponseDto> {
    const current = await this.raffleRepository.findById(id);
    if (!current) {
      throw new NotFoundError('Rifa não encontrada.', 'RAFFLE_NOT_FOUND');
    }

    const r = current.raffle;
    const nextTitle = dto.title?.trim() ?? r.title;
    let nextSlug = r.slug;

    if (dto.slug?.trim()) {
      nextSlug = Slug.fromText(dto.slug);
    } else if (dto.title && nextTitle !== r.title) {
      nextSlug = Slug.fromText(nextTitle);
    }

    if (nextSlug.value !== r.slug.value) {
      const slugOwner = await this.raffleRepository.findBySlug(nextSlug.value);
      if (slugOwner && slugOwner.raffle.id.toString() !== r.id.toString()) {
        throw new ConflictError(
          `Já existe outra rifa usando o link "${nextSlug.value}". Escolha outro slug.`,
          'RAFFLE_SLUG_EXISTS',
        );
      }
    }

    const nextTotalTickets = dto.totalTickets ?? r.totalTickets;

    if (nextTotalTickets < r.totalTickets) {
      const occupied = await this.raffleRepository.findOccupiedTickets(id);
      const maxOccupied = occupied.reduce(
        (max, item) => (item.number > max ? item.number : max),
        0,
      );
      if (maxOccupied > nextTotalTickets) {
        throw new ValidationError(
          `Não é possível reduzir para ${nextTotalTickets} cotas porque a cota #${maxOccupied} já está reservada ou paga.`,
          'CANNOT_REDUCE_BELOW_OCCUPIED_TICKET',
        );
      }
    }

    const packages = dto.packages
      ? dto.packages.map((p) =>
          RafflePackage.create({
            name: p.name,
            quantity: p.quantity,
            totalPrice: Money.fromReais(p.totalPriceReais),
            isPopular: p.isPopular ?? false,
          }),
        )
      : r.packages;

    const updated = Raffle.create(
      {
        title: nextTitle,
        slug: nextSlug,
        description: dto.description ?? r.description,
        prizeDescription: dto.prizeDescription ?? r.prizeDescription,
        imageUrl: dto.imageUrl !== undefined ? dto.imageUrl : r.imageUrl,
        ticketPrice:
          dto.ticketPriceReais !== undefined
            ? Money.fromReais(dto.ticketPriceReais)
            : r.ticketPrice,
        totalTickets: nextTotalTickets,
        minTicketsPerOrder: dto.minTicketsPerOrder ?? r.minTicketsPerOrder,
        maxTicketsPerOrder: dto.maxTicketsPerOrder ?? r.maxTicketsPerOrder,
        status: dto.status ?? r.status,
        drawDate:
          dto.drawDate !== undefined
            ? dto.drawDate
              ? new Date(dto.drawDate)
              : null
            : r.drawDate,
        winningNumber: r.winningNumber,
        winnerUserId: r.winnerUserId,
        packages,
        createdAt: r.createdAt,
        updatedAt: new Date(),
      },
      r.id,
    );

    const saved = await this.raffleRepository.save(updated);
    return RaffleMapper.toResponseDto(saved);
  }
}
