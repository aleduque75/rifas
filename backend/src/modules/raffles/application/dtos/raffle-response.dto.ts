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
