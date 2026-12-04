import { Raffle } from '../entities/raffle.entity';
import { RaffleStatus } from '../enums/raffle-status.enum';

export const RAFFLE_REPOSITORY = Symbol('RAFFLE_REPOSITORY');

export interface RaffleStats {
  soldCount: number;
  reservedCount: number;
  availableCount: number;
  progressPercent: number;
}

export interface RaffleWithStats {
  raffle: Raffle;
  stats: RaffleStats;
  winner?: {
    id: string;
    name: string;
  } | null;
}

export interface TicketBoardItem {
  number: number;
  status: 'RESERVED' | 'PAID';
}

export interface ResetRaffleHistoryResult {
  raffle: RaffleWithStats;
  deletedOrdersCount: number;
  deletedTicketsCount: number;
}

export interface RaffleReportBuyerInfo {
  id: string;
  name: string;
  phone: string;
  email: string;
}

export interface RaffleReportOrderRecord {
  id: string;
  code: string;
  status: 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED';
  quantity: number;
  ticketNumbers: number[];
  totalAmountCents: number;
  paidAt: Date | null;
  createdAt: Date;
  adminNotes: string | null;
  buyer: RaffleReportBuyerInfo;
}

export interface RaffleReportTicketRecord {
  number: number;
  status: 'RESERVED' | 'PAID';
  orderId: string;
  orderCode: string;
  paidAt: Date | null;
  createdAt: Date;
  buyer: RaffleReportBuyerInfo;
}

export interface RaffleReportRawData {
  raffleWithStats: RaffleWithStats;
  orders: RaffleReportOrderRecord[];
  tickets: RaffleReportTicketRecord[];
}

export interface IRaffleRepository {
  findById(id: string): Promise<RaffleWithStats | null>;
  findBySlug(slug: string): Promise<RaffleWithStats | null>;
  findAll(options?: {
    includeAllStatuses?: boolean;
    status?: RaffleStatus;
  }): Promise<RaffleWithStats[]>;
  findOccupiedTickets(raffleId: string): Promise<TicketBoardItem[]>;
  findPaidTicketOwner(
    raffleId: string,
    ticketNumber: number,
  ): Promise<{ userId: string; userName: string } | null>;
  findAllPaidTickets(
    raffleId: string,
  ): Promise<Array<{ number: number; userId: string; userName: string }>>;
  findReportData(raffleId: string): Promise<RaffleReportRawData | null>;
  save(raffle: Raffle): Promise<RaffleWithStats>;
  resetHistory(raffle: Raffle): Promise<ResetRaffleHistoryResult>;
  delete(id: string): Promise<void>;
}
