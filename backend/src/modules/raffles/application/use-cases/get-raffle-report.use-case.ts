import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '../../../../shared/domain/domain-error';
import {
  IRaffleRepository,
  RAFFLE_REPOSITORY,
} from '../../domain/repositories/raffle.repository.interface';
import {
  RaffleReportBuyerDto,
  RaffleReportResponseDto,
} from '../dtos/raffle-response.dto';
import { RaffleMapper } from '../../infrastructure/mappers/raffle.mapper';

interface BuyerAccumulator {
  userId: string;
  name: string;
  phone: string;
  email: string;
  paidTickets: number[];
  reservedTickets: number[];
  paidOrdersCount: number;
  pendingOrdersCount: number;
  totalPaidCents: number;
  totalPendingCents: number;
  lastOrderAt: Date;
}

@Injectable()
export class GetRaffleReportUseCase {
  constructor(
    @Inject(RAFFLE_REPOSITORY)
    private readonly raffleRepository: IRaffleRepository,
  ) {}

  async execute(raffleId: string): Promise<RaffleReportResponseDto> {
    const raw = await this.raffleRepository.findReportData(raffleId);
    if (!raw) {
      throw new NotFoundError('Rifa não encontrada.', 'RAFFLE_NOT_FOUND');
    }

    const { raffle, stats } = raw.raffleWithStats;

    let confirmedRevenueCents = 0;
    let pendingRevenueCents = 0;
    let paidOrdersCount = 0;
    let pendingOrdersCount = 0;
    let cancelledOrdersCount = 0;
    let expiredOrdersCount = 0;

    const buyersMap = new Map<string, BuyerAccumulator>();

    const getOrCreateBuyer = (
      buyer: { id: string; name: string; phone: string; email: string },
      orderDate: Date,
    ): BuyerAccumulator => {
      const existing = buyersMap.get(buyer.id);
      if (existing) {
        if (orderDate > existing.lastOrderAt) {
          existing.lastOrderAt = orderDate;
        }
        return existing;
      }
      const created: BuyerAccumulator = {
        userId: buyer.id,
        name: buyer.name,
        phone: buyer.phone,
        email: buyer.email,
        paidTickets: [],
        reservedTickets: [],
        paidOrdersCount: 0,
        pendingOrdersCount: 0,
        totalPaidCents: 0,
        totalPendingCents: 0,
        lastOrderAt: orderDate,
      };
      buyersMap.set(buyer.id, created);
      return created;
    };

    for (const order of raw.orders) {
      if (order.status === 'PAID') {
        paidOrdersCount += 1;
        confirmedRevenueCents += order.totalAmountCents;
        const acc = getOrCreateBuyer(order.buyer, order.createdAt);
        acc.paidOrdersCount += 1;
        acc.totalPaidCents += order.totalAmountCents;
      } else if (order.status === 'PENDING') {
        pendingOrdersCount += 1;
        pendingRevenueCents += order.totalAmountCents;
        const acc = getOrCreateBuyer(order.buyer, order.createdAt);
        acc.pendingOrdersCount += 1;
        acc.totalPendingCents += order.totalAmountCents;
      } else if (order.status === 'CANCELLED') {
        cancelledOrdersCount += 1;
      } else if (order.status === 'EXPIRED') {
        expiredOrdersCount += 1;
      }
    }

    for (const ticket of raw.tickets) {
      const acc = getOrCreateBuyer(ticket.buyer, ticket.createdAt);
      if (ticket.status === 'PAID') {
        acc.paidTickets.push(ticket.number);
      } else {
        acc.reservedTickets.push(ticket.number);
      }
    }

    const buyers: RaffleReportBuyerDto[] = Array.from(buyersMap.values())
      .map((acc) => {
        acc.paidTickets.sort((a, b) => a - b);
        acc.reservedTickets.sort((a, b) => a - b);
        return {
          userId: acc.userId,
          name: acc.name,
          phone: acc.phone,
          email: acc.email,
          paidTicketsCount: acc.paidTickets.length,
          reservedTicketsCount: acc.reservedTickets.length,
          paidTicketsFormatted: acc.paidTickets.map((n) =>
            raffle.formatTicketNumber(n),
          ),
          reservedTicketsFormatted: acc.reservedTickets.map((n) =>
            raffle.formatTicketNumber(n),
          ),
          paidOrdersCount: acc.paidOrdersCount,
          pendingOrdersCount: acc.pendingOrdersCount,
          totalPaidCents: acc.totalPaidCents,
          totalPaidReais: Number((acc.totalPaidCents / 100).toFixed(2)),
          totalPendingCents: acc.totalPendingCents,
          totalPendingReais: Number((acc.totalPendingCents / 100).toFixed(2)),
          lastOrderAt: acc.lastOrderAt.toISOString(),
        };
      })
      .sort((a, b) => {
        if (b.paidTicketsCount !== a.paidTicketsCount) {
          return b.paidTicketsCount - a.paidTicketsCount;
        }
        if (b.reservedTicketsCount !== a.reservedTicketsCount) {
          return b.reservedTicketsCount - a.reservedTicketsCount;
        }
        return a.name.localeCompare(b.name, 'pt-BR');
      });

    const uniquePaidBuyersCount = buyers.filter(
      (b) => b.paidTicketsCount > 0,
    ).length;

    return {
      raffle: RaffleMapper.toResponseDto(raw.raffleWithStats),
      summary: {
        totalTickets: raffle.totalTickets,
        paidTicketsCount: stats.soldCount,
        reservedTicketsCount: stats.reservedCount,
        availableTicketsCount: stats.availableCount,
        progressPercent: stats.progressPercent,
        confirmedRevenueCents,
        confirmedRevenueReais: Number((confirmedRevenueCents / 100).toFixed(2)),
        pendingRevenueCents,
        pendingRevenueReais: Number((pendingRevenueCents / 100).toFixed(2)),
        uniquePaidBuyersCount,
        uniqueTotalBuyersCount: buyers.length,
        paidOrdersCount,
        pendingOrdersCount,
        cancelledOrdersCount,
        expiredOrdersCount,
      },
      buyers,
      tickets: raw.tickets.map((t) => ({
        number: t.number,
        numberFormatted: raffle.formatTicketNumber(t.number),
        status: t.status,
        orderId: t.orderId,
        orderCode: t.orderCode,
        paidAt: t.paidAt ? t.paidAt.toISOString() : null,
        createdAt: t.createdAt.toISOString(),
        buyer: t.buyer,
      })),
      orders: raw.orders.map((o) => ({
        id: o.id,
        code: o.code,
        status: o.status,
        quantity: o.quantity,
        ticketNumbersFormatted: [...o.ticketNumbers]
          .sort((a, b) => a - b)
          .map((n) => raffle.formatTicketNumber(n)),
        totalAmountCents: o.totalAmountCents,
        totalAmountReais: Number((o.totalAmountCents / 100).toFixed(2)),
        paidAt: o.paidAt ? o.paidAt.toISOString() : null,
        createdAt: o.createdAt.toISOString(),
        adminNotes: o.adminNotes,
        buyer: o.buyer,
      })),
    };
  }
}
