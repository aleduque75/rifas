import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RafflesModule } from '../raffles/raffles.module';
import { SettingsModule } from '../settings/settings.module';
import { ORDER_REPOSITORY } from './domain/repositories/order.repository.interface';
import { PIX_GENERATOR } from './application/ports/pix-generator.port';
import { PrismaOrderRepository } from './infrastructure/repositories/prisma-order.repository';
import { StaticPixBrCodeAdapter } from './infrastructure/adapters/static-pix-brcode.adapter';
import { OrderExpirationScheduler } from './infrastructure/schedulers/order-expiration.scheduler';
import { TelegramBotService } from './infrastructure/telegram/telegram-bot.service';
import { CreateOrderUseCase } from './application/use-cases/create-order.use-case';
import { QuickCreateOrderUseCase } from './application/use-cases/quick-create-order.use-case';
import { GetOrderByIdUseCase } from './application/use-cases/get-order-by-id.use-case';
import { ListUserOrdersUseCase } from './application/use-cases/list-user-orders.use-case';
import { LookupTicketsUseCase } from './application/use-cases/lookup-tickets.use-case';
import { ListAdminOrdersUseCase } from './application/use-cases/list-admin-orders.use-case';
import { ApproveOrderUseCase } from './application/use-cases/approve-order.use-case';
import { RejectOrderUseCase } from './application/use-cases/reject-order.use-case';
import { ExpirePendingOrdersUseCase } from './application/use-cases/expire-pending-orders.use-case';
import { GetAdminDashboardUseCase } from './application/use-cases/get-admin-dashboard.use-case';
import { NotifyOrderPaymentUseCase } from './application/use-cases/notify-order-payment.use-case';
import { OrdersController } from './presentation/controllers/orders.controller';
import { AdminOrdersController } from './presentation/controllers/admin-orders.controller';
import { AdminTelegramController } from './presentation/controllers/admin-telegram.controller';

@Module({
  imports: [AuthModule, RafflesModule, SettingsModule],
  controllers: [OrdersController, AdminOrdersController, AdminTelegramController],
  providers: [
    { provide: ORDER_REPOSITORY, useClass: PrismaOrderRepository },
    { provide: PIX_GENERATOR, useClass: StaticPixBrCodeAdapter },
    TelegramBotService,
    CreateOrderUseCase,
    QuickCreateOrderUseCase,
    GetOrderByIdUseCase,
    ListUserOrdersUseCase,
    LookupTicketsUseCase,
    ListAdminOrdersUseCase,
    ApproveOrderUseCase,
    RejectOrderUseCase,
    ExpirePendingOrdersUseCase,
    GetAdminDashboardUseCase,
    NotifyOrderPaymentUseCase,
    OrderExpirationScheduler,
  ],
})
export class OrdersModule {}
