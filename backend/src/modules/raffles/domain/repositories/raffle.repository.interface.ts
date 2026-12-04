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
  save(raffle: Raffle): Promise<RaffleWithStats>;
  resetHistory(raffle: Raffle): Promise<ResetRaffleHistoryResult>;
  delete(id: string): Promise<void>;
}
