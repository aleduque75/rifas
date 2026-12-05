import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../auth/presentation/guards/jwt-auth.guard';
import { RolesGuard } from '../../../auth/presentation/guards/roles.guard';
import { Roles } from '../../../auth/presentation/decorators/roles.decorator';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator';
import { AuthenticatedUser } from '../../../auth/infrastructure/strategies/jwt.strategy';
import { UserRole } from '../../../auth/domain/enums/user-role.enum';
import { OrderStatus } from '../../domain/enums/order-status.enum';
import { AdminOrderActionDto } from '../../application/dtos/create-order.dto';
import { ListAdminOrdersUseCase } from '../../application/use-cases/list-admin-orders.use-case';
import { ApproveOrderUseCase } from '../../application/use-cases/approve-order.use-case';
import { RejectOrderUseCase } from '../../application/use-cases/reject-order.use-case';
import { ExpirePendingOrdersUseCase } from '../../application/use-cases/expire-pending-orders.use-case';
import { GetAdminDashboardUseCase } from '../../application/use-cases/get-admin-dashboard.use-case';
import { TelegramBotService } from '../../infrastructure/telegram/telegram-bot.service';

@ApiTags('Admin - Pedidos & Aprovação PIX')
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiBearerAuth()
export class AdminOrdersController {
  constructor(
    private readonly listAdminOrdersUseCase: ListAdminOrdersUseCase,
    private readonly approveOrderUseCase: ApproveOrderUseCase,
    private readonly rejectOrderUseCase: RejectOrderUseCase,
    private readonly expirePendingOrdersUseCase: ExpirePendingOrdersUseCase,
    private readonly getAdminDashboardUseCase: GetAdminDashboardUseCase,
    private readonly telegramBotService: TelegramBotService,
  ) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Métricas gerais do painel administrativo' })
  getDashboard() {
    return this.getAdminDashboardUseCase.execute();
  }

  @Get('orders')
  @ApiOperation({ summary: 'Listar pedidos para conferência e aprovação PIX' })
  @ApiQuery({ name: 'status', required: false, enum: OrderStatus })
  @ApiQuery({ name: 'raffleId', required: false })
  @ApiQuery({ name: 'search', required: false })
  listOrders(
    @Query('status') status?: OrderStatus,
    @Query('raffleId') raffleId?: string,
    @Query('search') search?: string,
  ) {
    return this.listAdminOrdersUseCase.execute({ status, raffleId, search });
  }

  @Post('orders/:id/approve')
  @ApiOperation({
    summary:
      'Aprovar pagamento PIX manualmente e confirmar cotas (também reativa pedidos expirados ou cancelados)',
  })
  async approve(
    @Param('id') id: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: AdminOrderActionDto,
  ) {
    const updated = await this.approveOrderUseCase.execute(
      id,
      admin.id,
      dto.notes,
      { replaceUnavailableTickets: dto.replaceUnavailableTickets },
    );
    void this.telegramBotService.notifyOrderStatusChanged(updated, 'APPROVED');
    return updated;
  }

  @Post('orders/:id/reject')
  @ApiOperation({ summary: 'Cancelar pedido pendente e liberar cotas na grade' })
  async reject(
    @Param('id') id: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: AdminOrderActionDto,
  ) {
    const updated = await this.rejectOrderUseCase.execute(
      id,
      admin.id,
      dto.notes,
    );
    void this.telegramBotService.notifyOrderStatusChanged(updated, 'REJECTED');
    return updated;
  }

  @Post('orders/expire-overdue')
  @ApiOperation({ summary: 'Forçar expiração imediata de reservas vencidas' })
  async expireOverdue() {
    const expiredCount = await this.expirePendingOrdersUseCase.execute();
    return { expiredCount };
  }
}
