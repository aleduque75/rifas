import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '../../../../shared/domain/domain-error';
import {
  IRaffleRepository,
  RAFFLE_REPOSITORY,
} from '../../domain/repositories/raffle.repository.interface';
import { RaffleTicketsBoardResponseDto } from '../dtos/raffle-response.dto';

@Injectable()
export class GetRaffleTicketsUseCase {
  constructor(
    @Inject(RAFFLE_REPOSITORY)
    private readonly raffleRepository: IRaffleRepository,
  ) {}

  async execute(slugOrId: string): Promise<RaffleTicketsBoardResponseDto> {
    const found =
      (await this.raffleRepository.findBySlug(slugOrId)) ??
      (await this.raffleRepository.findById(slugOrId));

    if (!found) {
      throw new NotFoundError('Rifa não encontrada.', 'RAFFLE_NOT_FOUND');
    }

    const occupied = await this.raffleRepository.findOccupiedTickets(
      found.raffle.id.toString(),
    );

    const reservedNumbers: number[] = [];
    const paidNumbers: number[] = [];

    for (const item of occupied) {
      if (item.status === 'PAID') {
        paidNumbers.push(item.number);
      } else {
        reservedNumbers.push(item.number);
      }
    }

    return {
      raffleId: found.raffle.id.toString(),
      totalTickets: found.raffle.totalTickets,
      padLength: Math.max(3, String(found.raffle.totalTickets).length),
      reservedNumbers,
      paidNumbers,
    };
  }
}
