import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../auth/presentation/guards/jwt-auth.guard';
import { RolesGuard } from '../../../auth/presentation/guards/roles.guard';
import { Roles } from '../../../auth/presentation/decorators/roles.decorator';
import { UserRole } from '../../../auth/domain/enums/user-role.enum';
import { CreateRaffleDto } from '../../application/dtos/create-raffle.dto';
import {
  DrawWinnerDto,
  ResetRaffleDto,
  UpdateRaffleDto,
} from '../../application/dtos/update-raffle.dto';
import { CreateRaffleUseCase } from '../../application/use-cases/create-raffle.use-case';
import { UpdateRaffleUseCase } from '../../application/use-cases/update-raffle.use-case';
import { ListRafflesUseCase } from '../../application/use-cases/list-raffles.use-case';
import { DrawRaffleWinnerUseCase } from '../../application/use-cases/draw-raffle-winner.use-case';
import { ResetRaffleHistoryUseCase } from '../../application/use-cases/reset-raffle-history.use-case';
import { GetRaffleReportUseCase } from '../../application/use-cases/get-raffle-report.use-case';
import { DeleteRaffleUseCase } from '../../application/use-cases/delete-raffle.use-case';

@ApiTags('Admin - Rifas')
@Controller('admin/raffles')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiBearerAuth()
export class AdminRafflesController {
  constructor(
    private readonly listRafflesUseCase: ListRafflesUseCase,
    private readonly createRaffleUseCase: CreateRaffleUseCase,
    private readonly updateRaffleUseCase: UpdateRaffleUseCase,
    private readonly drawRaffleWinnerUseCase: DrawRaffleWinnerUseCase,
    private readonly resetRaffleHistoryUseCase: ResetRaffleHistoryUseCase,
    private readonly getRaffleReportUseCase: GetRaffleReportUseCase,
    private readonly deleteRaffleUseCase: DeleteRaffleUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Listar todas as rifas (incluindo rascunhos e pausadas)' })
  listAll() {
    return this.listRafflesUseCase.execute({ includeAllStatuses: true });
  }

  @Get(':id/report')
  @ApiOperation({
    summary: 'Relatório completo de compradores, cotas vendidas/reservadas e pedidos da rifa',
  })
  getReport(@Param('id') id: string) {
    return this.getRaffleReportUseCase.execute(id);
  }

  @Post()
  @ApiOperation({ summary: 'Criar nova rifa com pacotes promocionais' })
  create(@Body() dto: CreateRaffleDto) {
    return this.createRaffleUseCase.execute(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Atualizar dados, status ou pacotes da rifa' })
  update(@Param('id') id: string, @Body() dto: UpdateRaffleDto) {
    return this.updateRaffleUseCase.execute(id, dto);
  }

  @Post(':id/draw')
  @ApiOperation({ summary: 'Realizar sorteio (aleatório ou por número da Loteria Federal)' })
  drawWinner(@Param('id') id: string, @Body() dto: DrawWinnerDto) {
    return this.drawRaffleWinnerUseCase.execute(id, dto);
  }

  @Post(':id/reset')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Zerar rifa e limpar todo o histórico de pedidos, cotas e ganhador',
  })
  resetHistory(@Param('id') id: string, @Body() dto: ResetRaffleDto) {
    return this.resetRaffleHistoryUseCase.execute(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Excluir rifa sem pedidos vinculados' })
  delete(@Param('id') id: string) {
    return this.deleteRaffleUseCase.execute(id);
  }
}
