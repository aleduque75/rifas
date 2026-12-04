import { Injectable } from '@nestjs/common';
import {
  RaffleStatus as PrismaRaffleStatus,
  TicketStatus as PrismaTicketStatus,
} from '@prisma/client';
import { PrismaService } from '../../../../infrastructure/database/prisma.service';
import {
  IRaffleRepository,
  RaffleReportRawData,
  RaffleStats,
  RaffleWithStats,
  ResetRaffleHistoryResult,
  TicketBoardItem,
} from '../../domain/repositories/raffle.repository.interface';
import { Raffle } from '../../domain/entities/raffle.entity';
import { RaffleStatus } from '../../domain/enums/raffle-status.enum';
import { RaffleMapper } from '../mappers/raffle.mapper';

@Injectable()
export class PrismaRaffleRepository implements IRaffleRepository {
  constructor(private readonly prisma: PrismaService) {}

  private async computeStats(
    raffleId: string,
    totalTickets: number,
  ): Promise<RaffleStats> {
    const grouped = await this.prisma.raffleTicket.groupBy({
      by: ['status'],
      where: { raffleId },
      _count: { _all: true },
    });

    let soldCount = 0;
    let reservedCount = 0;
    for (const row of grouped) {
      if (row.status === PrismaTicketStatus.PAID) {
        soldCount = row._count._all;
      } else if (row.status === PrismaTicketStatus.RESERVED) {
        reservedCount = row._count._all;
      }
    }

    const availableCount = Math.max(0, totalTickets - soldCount - reservedCount);
    const progressPercent =
      totalTickets > 0
        ? Math.min(100, Math.round((soldCount / totalTickets) * 100))
        : 0;

    return {
      soldCount,
      reservedCount,
      availableCount,
      progressPercent,
    };
  }

  async findById(id: string): Promise<RaffleWithStats | null> {
    const raw = await this.prisma.raffle.findUnique({
      where: { id },
      include: {
        packages: { orderBy: { quantity: 'asc' } },
        winnerUser: { select: { id: true, name: true } },
      },
    });
    if (!raw) return null;

    const stats = await this.computeStats(raw.id, raw.totalTickets);
    return {
      raffle: RaffleMapper.toDomain(raw),
      stats,
      winner: raw.winnerUser,
    };
  }

  async findBySlug(slug: string): Promise<RaffleWithStats | null> {
    const raw = await this.prisma.raffle.findUnique({
      where: { slug },
      include: {
        packages: { orderBy: { quantity: 'asc' } },
        winnerUser: { select: { id: true, name: true } },
      },
    });
    if (!raw) return null;

    const stats = await this.computeStats(raw.id, raw.totalTickets);
    return {
      raffle: RaffleMapper.toDomain(raw),
      stats,
      winner: raw.winnerUser,
    };
  }

  async findAll(options?: {
    includeAllStatuses?: boolean;
    status?: RaffleStatus;
  }): Promise<RaffleWithStats[]> {
    const where: { status?: PrismaRaffleStatus | { in: PrismaRaffleStatus[] } } =
      {};

    if (options?.status) {
      where.status = options.status as unknown as PrismaRaffleStatus;
    } else if (!options?.includeAllStatuses) {
      where.status = {
        in: [PrismaRaffleStatus.ACTIVE, PrismaRaffleStatus.FINISHED],
      };
    }

    const raws = await this.prisma.raffle.findMany({
      where,
      include: {
        packages: { orderBy: { quantity: 'asc' } },
        winnerUser: { select: { id: true, name: true } },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });

    const results: RaffleWithStats[] = [];
    for (const raw of raws) {
      const stats = await this.computeStats(raw.id, raw.totalTickets);
      results.push({
        raffle: RaffleMapper.toDomain(raw),
        stats,
        winner: raw.winnerUser,
      });
    }
    return results;
  }

  async findOccupiedTickets(raffleId: string): Promise<TicketBoardItem[]> {
    const rows = await this.prisma.raffleTicket.findMany({
      where: { raffleId },
      select: { number: true, status: true },
      orderBy: { number: 'asc' },
    });
    return rows.map((row) => ({
      number: row.number,
      status: row.status as 'RESERVED' | 'PAID',
    }));
  }

  async findPaidTicketOwner(
    raffleId: string,
    ticketNumber: number,
  ): Promise<{ userId: string; userName: string } | null> {
    const ticket = await this.prisma.raffleTicket.findFirst({
      where: {
        raffleId,
        number: ticketNumber,
        status: PrismaTicketStatus.PAID,
      },
      include: {
        order: {
          include: {
            user: { select: { id: true, name: true } },
          },
        },
      },
    });
    if (!ticket) return null;
    return {
      userId: ticket.order.user.id,
      userName: ticket.order.user.name,
    };
  }

  async findAllPaidTickets(
    raffleId: string,
  ): Promise<Array<{ number: number; userId: string; userName: string }>> {
    const tickets = await this.prisma.raffleTicket.findMany({
      where: {
        raffleId,
        status: PrismaTicketStatus.PAID,
      },
      include: {
        order: {
          include: {
            user: { select: { id: true, name: true } },
          },
        },
      },
    });
    return tickets.map((t) => ({
      number: t.number,
      userId: t.order.user.id,
      userName: t.order.user.name,
    }));
  }

  async findReportData(raffleId: string): Promise<RaffleReportRawData | null> {
    const raffleWithStats = await this.findById(raffleId);
    if (!raffleWithStats) return null;

    const [orders, tickets] = await Promise.all([
      this.prisma.order.findMany({
        where: { raffleId },
        include: {
          user: {
            select: { id: true, name: true, phone: true, email: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.raffleTicket.findMany({
        where: { raffleId },
        include: {
          order: {
            select: {
              id: true,
              code: true,
              paidAt: true,
              createdAt: true,
              user: {
                select: { id: true, name: true, phone: true, email: true },
              },
            },
          },
        },
        orderBy: { number: 'asc' },
      }),
    ]);

    return {
      raffleWithStats,
      orders: orders.map((o) => ({
        id: o.id,
        code: o.code,
        status: o.status as 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED',
        quantity: o.quantity,
        ticketNumbers: o.ticketNumbers,
        totalAmountCents: o.totalAmountCents,
        paidAt: o.paidAt,
        createdAt: o.createdAt,
        adminNotes: o.adminNotes,
        buyer: {
          id: o.user.id,
          name: o.user.name,
          phone: o.user.phone,
          email: o.user.email,
        },
      })),
      tickets: tickets.map((t) => ({
        number: t.number,
        status: t.status as 'RESERVED' | 'PAID',
        orderId: t.order.id,
        orderCode: t.order.code,
        paidAt: t.order.paidAt,
        createdAt: t.order.createdAt,
        buyer: {
          id: t.order.user.id,
          name: t.order.user.name,
          phone: t.order.user.phone,
          email: t.order.user.email,
        },
      })),
    };
  }

  async save(raffle: Raffle): Promise<RaffleWithStats> {
    const data = RaffleMapper.toPersistence(raffle);
    const packagesData = raffle.packages.map((pkg) => ({
      id: pkg.id.toString(),
      name: pkg.name,
      quantity: pkg.quantity,
      totalPriceCents: pkg.totalPrice.cents,
      isPopular: pkg.isPopular,
    }));

    await this.prisma.$transaction(async (tx) => {
      const exists = await tx.raffle.findUnique({ where: { id: data.id } });
      if (exists) {
        await tx.rafflePackage.deleteMany({ where: { raffleId: data.id } });
        await tx.raffle.update({
          where: { id: data.id },
          data: {
            title: data.title,
            slug: data.slug,
            description: data.description,
            prizeDescription: data.prizeDescription,
            imageUrl: data.imageUrl,
            ticketPriceCents: data.ticketPriceCents,
            totalTickets: data.totalTickets,
            minTicketsPerOrder: data.minTicketsPerOrder,
            maxTicketsPerOrder: data.maxTicketsPerOrder,
            status: data.status,
            drawDate: data.drawDate,
            winningNumber: data.winningNumber,
            winnerUserId: data.winnerUserId,
            packages: {
              create: packagesData,
            },
          },
        });
      } else {
        await tx.raffle.create({
          data: {
            ...data,
            packages: {
              create: packagesData,
            },
          },
        });
      }
    });

    const refreshed = await this.findById(data.id);
    if (!refreshed) {
      throw new Error('Falha ao recarregar a rifa após salvar.');
    }
    return refreshed;
  }

  async resetHistory(raffle: Raffle): Promise<ResetRaffleHistoryResult> {
    const raffleId = raffle.id.toString();

    const { deletedOrdersCount, deletedTicketsCount } =
      await this.prisma.$transaction(async (tx) => {
        const deletedTickets = await tx.raffleTicket.deleteMany({
          where: { raffleId },
        });
        const deletedOrders = await tx.order.deleteMany({
          where: { raffleId },
        });
        await tx.raffle.update({
          where: { id: raffleId },
          data: {
            status: raffle.status as unknown as PrismaRaffleStatus,
            winningNumber: raffle.winningNumber,
            winnerUserId: raffle.winnerUserId,
          },
        });

        return {
          deletedOrdersCount: deletedOrders.count,
          deletedTicketsCount: deletedTickets.count,
        };
      });

    const refreshed = await this.findById(raffleId);
    if (!refreshed) {
      throw new Error('Falha ao recarregar a rifa após zerar o histórico.');
    }

    return {
      raffle: refreshed,
      deletedOrdersCount,
      deletedTicketsCount,
    };
  }

  async delete(id: string): Promise<void> {
    await this.prisma.raffle.delete({ where: { id } });
  }
}
