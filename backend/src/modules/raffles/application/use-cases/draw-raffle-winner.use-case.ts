import { Inject, Injectable } from '@nestjs/common';
import { randomInt } from 'crypto';
import {
  NotFoundError,
  ValidationError,
} from '../../../../shared/domain/domain-error';
import {
  IRaffleRepository,
  RAFFLE_REPOSITORY,
} from '../../domain/repositories/raffle.repository.interface';
import { DrawWinnerDto } from '../dtos/update-raffle.dto';
import { RaffleResponseDto } from '../dtos/raffle-response.dto';
import { RaffleMapper } from '../../infrastructure/mappers/raffle.mapper';

@Injectable()
export class DrawRaffleWinnerUseCase {
  constructor(
    @Inject(RAFFLE_REPOSITORY)
    private readonly raffleRepository: IRaffleRepository,
  ) {}

  async execute(
    raffleId: string,
    dto: DrawWinnerDto,
  ): Promise<RaffleResponseDto> {
    const found = await this.raffleRepository.findById(raffleId);
    if (!found) {
      throw new NotFoundError('Rifa não encontrada.', 'RAFFLE_NOT_FOUND');
    }

    let winningNumber: number;
    let winnerUserId: string;

    if (dto.winningNumber !== undefined) {
      const owner = await this.raffleRepository.findPaidTicketOwner(
        raffleId,
        dto.winningNumber,
      );
      if (!owner) {
        throw new ValidationError(
          `A cota nº ${dto.winningNumber} não possui pagamento confirmado.`,
          'TICKET_NOT_PAID',
        );
      }
      winningNumber = dto.winningNumber;
      winnerUserId = owner.userId;
    } else {
      const paidTickets = await this.raffleRepository.findAllPaidTickets(raffleId);
      if (paidTickets.length === 0) {
        throw new ValidationError(
          'Não há nenhuma cota paga nesta rifa para realizar o sorteio.',
          'NO_PAID_TICKETS',
        );
      }
      const winnerIndex = randomInt(0, paidTickets.length);
      winningNumber = paidTickets[winnerIndex].number;
      winnerUserId = paidTickets[winnerIndex].userId;
    }

    found.raffle.finishWithWinner(winningNumber, winnerUserId);
    const saved = await this.raffleRepository.save(found.raffle);
    return RaffleMapper.toResponseDto(saved);
  }
}
