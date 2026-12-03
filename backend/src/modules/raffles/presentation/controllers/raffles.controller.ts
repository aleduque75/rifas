import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { RaffleStatus } from '../../domain/enums/raffle-status.enum';
import { ListRafflesUseCase } from '../../application/use-cases/list-raffles.use-case';
import { GetRaffleBySlugUseCase } from '../../application/use-cases/get-raffle-by-slug.use-case';
import { GetRaffleTicketsUseCase } from '../../application/use-cases/get-raffle-tickets.use-case';

@ApiTags('Rifas (Público)')
@Controller('raffles')
export class RafflesController {
  constructor(
    private readonly listRafflesUseCase: ListRafflesUseCase,
    private readonly getRaffleBySlugUseCase: GetRaffleBySlugUseCase,
    private readonly getRaffleTicketsUseCase: GetRaffleTicketsUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Listar rifas ativas e encerradas' })
  @ApiQuery({ name: 'status', required: false, enum: RaffleStatus })
  list(@Query('status') status?: RaffleStatus) {
    return this.listRafflesUseCase.execute({
      includeAllStatuses: false,
      status,
    });
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Buscar detalhes de uma rifa pelo slug' })
  getBySlug(@Param('slug') slug: string) {
    return this.getRaffleBySlugUseCase.execute(slug);
  }

  @Get(':slug/tickets')
  @ApiOperation({ summary: 'Obter mapa de cotas reservadas e pagas de uma rifa' })
  getTickets(@Param('slug') slug: string) {
    return this.getRaffleTicketsUseCase.execute(slug);
  }
}
