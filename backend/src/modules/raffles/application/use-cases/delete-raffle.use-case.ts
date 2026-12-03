import { Inject, Injectable } from '@nestjs/common';
import {
  NotFoundError,
  ValidationError,
} from '../../../../shared/domain/domain-error';
import {
  IRaffleRepository,
  RAFFLE_REPOSITORY,
} from '../../domain/repositories/raffle.repository.interface';

@Injectable()
export class DeleteRaffleUseCase {
  constructor(
    @Inject(RAFFLE_REPOSITORY)
    private readonly raffleRepository: IRaffleRepository,
  ) {}

  async execute(id: string): Promise<void> {
    const found = await this.raffleRepository.findById(id);
    if (!found) {
      throw new NotFoundError('Rifa não encontrada.', 'RAFFLE_NOT_FOUND');
    }
    if (found.stats.soldCount > 0 || found.stats.reservedCount > 0) {
      throw new ValidationError(
        'Não é possível excluir uma rifa que já possui cotas reservadas ou pagas. Pause ou cancele a rifa.',
        'RAFFLE_HAS_ORDERS',
      );
    }
    await this.raffleRepository.delete(id);
  }
}
