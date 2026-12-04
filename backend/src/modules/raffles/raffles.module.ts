import { Module } from '@nestjs/common';
import { RAFFLE_REPOSITORY } from './domain/repositories/raffle.repository.interface';
import { PrismaRaffleRepository } from './infrastructure/repositories/prisma-raffle.repository';
import { CreateRaffleUseCase } from './application/use-cases/create-raffle.use-case';
import { UpdateRaffleUseCase } from './application/use-cases/update-raffle.use-case';
import { ListRafflesUseCase } from './application/use-cases/list-raffles.use-case';
import { GetRaffleBySlugUseCase } from './application/use-cases/get-raffle-by-slug.use-case';
import { GetRaffleTicketsUseCase } from './application/use-cases/get-raffle-tickets.use-case';
import { DrawRaffleWinnerUseCase } from './application/use-cases/draw-raffle-winner.use-case';
import { ResetRaffleHistoryUseCase } from './application/use-cases/reset-raffle-history.use-case';
import { GetRaffleReportUseCase } from './application/use-cases/get-raffle-report.use-case';
import { DeleteRaffleUseCase } from './application/use-cases/delete-raffle.use-case';
import { RafflesController } from './presentation/controllers/raffles.controller';
import { AdminRafflesController } from './presentation/controllers/admin-raffles.controller';

@Module({
  controllers: [RafflesController, AdminRafflesController],
  providers: [
    { provide: RAFFLE_REPOSITORY, useClass: PrismaRaffleRepository },
    CreateRaffleUseCase,
    UpdateRaffleUseCase,
    ListRafflesUseCase,
    GetRaffleBySlugUseCase,
    GetRaffleTicketsUseCase,
    DrawRaffleWinnerUseCase,
    ResetRaffleHistoryUseCase,
    GetRaffleReportUseCase,
    DeleteRaffleUseCase,
  ],
  exports: [RAFFLE_REPOSITORY],
})
export class RafflesModule {}
