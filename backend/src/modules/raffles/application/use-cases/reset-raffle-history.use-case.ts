import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '../../../../shared/domain/domain-error';
import {
  IRaffleRepository,
  RAFFLE_REPOSITORY,
} from '../../domain/repositories/raffle.repository.interface';
import { ResetRaffleDto } from '../dtos/update-raffle.dto';
import { ResetRaffleResponseDto } from '../dtos/raffle-response.dto';
import { RaffleMapper } from '../../infrastructure/mappers/raffle.mapper';

@Injectable()
export class ResetRaffleHistoryUseCase {
  constructor(
    @Inject(RAFFLE_REPOSITORY)
    private readonly raffleRepository: IRaffleRepository,
  ) {}

  async execute(
    raffleId: string,
    dto: ResetRaffleDto = {},
  ): Promise<ResetRaffleResponseDto> {
    const found = await this.raffleRepository.findById(raffleId);
    if (!found) {
      throw new NotFoundError('Rifa não encontrada.', 'RAFFLE_NOT_FOUND');
    }

    const activateImmediately = dto.activateImmediately ?? true;
    found.raffle.resetHistory(activateImmediately);

    const result = await this.raffleRepository.resetHistory(found.raffle);

    return {
      raffle: RaffleMapper.toResponseDto(result.raffle),
      deletedOrdersCount: result.deletedOrdersCount,
      deletedTicketsCount: result.deletedTicketsCount,
    };
  }
}
