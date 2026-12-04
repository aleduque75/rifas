import { RaffleStatus } from '../../domain/enums/raffle-status.enum';
import { RaffleStats } from '../../domain/repositories/raffle.repository.interface';

export interface RafflePackageResponseDto {
  id: string;
  name: string;
  quantity: number;
  totalPriceCents: number;
  totalPriceReais: number;
  pricePerTicketReais: number;
  savingsPercent: number;
  isPopular: boolean;
}

export interface RaffleResponseDto {
  id: string;
  title: string;
  slug: string;
  description: string;
  prizeDescription: string;
  imageUrl: string | null;
  ticketPriceCents: number;
  ticketPriceReais: number;
  totalTickets: number;
  minTicketsPerOrder: number;
  maxTicketsPerOrder: number;
  status: RaffleStatus;
  drawDate: string | null;
  winningNumber: number | null;
  winningNumberFormatted: string | null;
  winner: {
    id: string;
    name: string;
  } | null;
  packages: RafflePackageResponseDto[];
  stats: RaffleStats;
  createdAt: string;
  updatedAt: string;
}

export interface RaffleTicketsBoardResponseDto {
  raffleId: string;
  totalTickets: number;
  padLength: number;
  reservedNumbers: number[];
  paidNumbers: number[];
}

export interface ResetRaffleResponseDto {
  raffle: RaffleResponseDto;
  deletedOrdersCount: number;
  deletedTicketsCount: number;
}

export interface RaffleReportBuyerDto {
  userId: string;
  name: string;
  phone: string;
  email: string;
  paidTicketsCount: number;
  reservedTicketsCount: number;
  paidTicketsFormatted: string[];
  reservedTicketsFormatted: string[];
  paidOrdersCount: number;
  pendingOrdersCount: number;
  totalPaidCents: number;
  totalPaidReais: number;
  totalPendingCents: number;
  totalPendingReais: number;
  lastOrderAt: string;
}

export interface RaffleReportTicketDto {
  number: number;
  numberFormatted: string;
  status: 'RESERVED' | 'PAID';
  orderId: string;
  orderCode: string;
  paidAt: string | null;
  createdAt: string;
  buyer: {
    id: string;
    name: string;
    phone: string;
    email: string;
  };
}

export interface RaffleReportOrderDto {
  id: string;
  code: string;
  status: 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED';
  quantity: number;
  ticketNumbersFormatted: string[];
  totalAmountCents: number;
  totalAmountReais: number;
  paidAt: string | null;
  createdAt: string;
  adminNotes: string | null;
  buyer: {
    id: string;
    name: string;
    phone: string;
    email: string;
  };
}

export interface RaffleReportSummaryDto {
  totalTickets: number;
  paidTicketsCount: number;
  reservedTicketsCount: number;
  availableTicketsCount: number;
  progressPercent: number;
  confirmedRevenueCents: number;
  confirmedRevenueReais: number;
  pendingRevenueCents: number;
  pendingRevenueReais: number;
  uniquePaidBuyersCount: number;
  uniqueTotalBuyersCount: number;
  paidOrdersCount: number;
  pendingOrdersCount: number;
  cancelledOrdersCount: number;
  expiredOrdersCount: number;
}

export interface RaffleReportResponseDto {
  raffle: RaffleResponseDto;
  summary: RaffleReportSummaryDto;
  buyers: RaffleReportBuyerDto[];
  tickets: RaffleReportTicketDto[];
  orders: RaffleReportOrderDto[];
}
