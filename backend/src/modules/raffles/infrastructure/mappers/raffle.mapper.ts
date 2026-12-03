import {
  Raffle as PrismaRaffle,
  RafflePackage as PrismaRafflePackage,
  RaffleStatus as PrismaRaffleStatus,
} from '@prisma/client';
import { UniqueEntityId } from '../../../../shared/domain/unique-entity-id.vo';
import { Raffle } from '../../domain/entities/raffle.entity';
import { RafflePackage } from '../../domain/entities/raffle-package.entity';
import { Money } from '../../domain/value-objects/money.vo';
import { Slug } from '../../domain/value-objects/slug.vo';
import { RaffleStatus } from '../../domain/enums/raffle-status.enum';
import { RaffleWithStats } from '../../domain/repositories/raffle.repository.interface';
import { RaffleResponseDto } from '../../application/dtos/raffle-response.dto';

type PrismaRaffleWithRelations = PrismaRaffle & {
  packages: PrismaRafflePackage[];
  winnerUser?: { id: string; name: string } | null;
};

export class RaffleMapper {
  public static toDomain(raw: PrismaRaffleWithRelations): Raffle {
    return Raffle.create(
      {
        title: raw.title,
        slug: Slug.create(raw.slug),
        description: raw.description,
        prizeDescription: raw.prizeDescription,
        imageUrl: raw.imageUrl,
        ticketPrice: Money.fromCents(raw.ticketPriceCents),
        totalTickets: raw.totalTickets,
        minTicketsPerOrder: raw.minTicketsPerOrder,
        maxTicketsPerOrder: raw.maxTicketsPerOrder,
        status: raw.status as unknown as RaffleStatus,
        drawDate: raw.drawDate,
        winningNumber: raw.winningNumber,
        winnerUserId: raw.winnerUserId,
        packages: raw.packages.map((pkg) =>
          RafflePackage.create(
            {
              name: pkg.name,
              quantity: pkg.quantity,
              totalPrice: Money.fromCents(pkg.totalPriceCents),
              isPopular: pkg.isPopular,
            },
            UniqueEntityId.create(pkg.id),
          ),
        ),
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      UniqueEntityId.create(raw.id),
    );
  }

  public static toPersistence(raffle: Raffle) {
    return {
      id: raffle.id.toString(),
      title: raffle.title,
      slug: raffle.slug.value,
      description: raffle.description,
      prizeDescription: raffle.prizeDescription,
      imageUrl: raffle.imageUrl,
      ticketPriceCents: raffle.ticketPrice.cents,
      totalTickets: raffle.totalTickets,
      minTicketsPerOrder: raffle.minTicketsPerOrder,
      maxTicketsPerOrder: raffle.maxTicketsPerOrder,
      status: raffle.status as unknown as PrismaRaffleStatus,
      drawDate: raffle.drawDate,
      winningNumber: raffle.winningNumber,
      winnerUserId: raffle.winnerUserId,
    };
  }

  public static toResponseDto(item: RaffleWithStats): RaffleResponseDto {
    const { raffle, stats, winner } = item;
    return {
      id: raffle.id.toString(),
      title: raffle.title,
      slug: raffle.slug.value,
      description: raffle.description,
      prizeDescription: raffle.prizeDescription,
      imageUrl: raffle.imageUrl,
      ticketPriceCents: raffle.ticketPrice.cents,
      ticketPriceReais: raffle.ticketPrice.reais,
      totalTickets: raffle.totalTickets,
      minTicketsPerOrder: raffle.minTicketsPerOrder,
      maxTicketsPerOrder: raffle.maxTicketsPerOrder,
      status: raffle.status,
      drawDate: raffle.drawDate ? raffle.drawDate.toISOString() : null,
      winningNumber: raffle.winningNumber,
      winningNumberFormatted:
        raffle.winningNumber !== null
          ? raffle.formatTicketNumber(raffle.winningNumber)
          : null,
      winner: winner ?? null,
      packages: raffle.packages.map((pkg) => {
        const regularCents = raffle.ticketPrice.cents * pkg.quantity;
        const savingsPercent =
          regularCents > 0
            ? Math.max(
                0,
                Math.round(
                  ((regularCents - pkg.totalPrice.cents) / regularCents) * 100,
                ),
              )
            : 0;
        return {
          id: pkg.id.toString(),
          name: pkg.name,
          quantity: pkg.quantity,
          totalPriceCents: pkg.totalPrice.cents,
          totalPriceReais: pkg.totalPrice.reais,
          pricePerTicketReais: Number(
            (pkg.totalPrice.reais / pkg.quantity).toFixed(2),
          ),
          savingsPercent,
          isPopular: pkg.isPopular,
        };
      }),
      stats,
      createdAt: raffle.createdAt.toISOString(),
      updatedAt: raffle.updatedAt.toISOString(),
    };
  }
}
