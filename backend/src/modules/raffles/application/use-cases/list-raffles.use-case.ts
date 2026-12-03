import { Inject, Injectable } from '@nestjs/common';
import { RaffleStatus } from '../../domain/enums/raffle-status.enum';
import {
  IRaffleRepository,
  RAFFLE_REPOSITORY,
} from '../../domain/repositories/raffle.repository.interface';
import { RaffleResponseDto } from '../dtos/raffle-response.dto';
import { RaffleMapper } from '../../infrastructure/mappers/raffle.mapper';

@Injectable()
export class ListRafflesUseCase {
  constructor(
    @Inject(RAFFLE_REPOSITORY)
    private readonly raffleRepository: IRaffleRepository,
  ) {}

  async execute(options?: {
    includeAllStatuses?: boolean;
    status?: RaffleStatus;
  }): Promise<RaffleResponseDto[]> {
    const raffles = await this.raffleRepository.findAll(options);
    return raffles.map(RaffleMapper.toResponseDto);
  }
}
