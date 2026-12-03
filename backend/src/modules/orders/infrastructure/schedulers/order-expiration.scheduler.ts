import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ExpirePendingOrdersUseCase } from '../../application/use-cases/expire-pending-orders.use-case';

@Injectable()
export class OrderExpirationScheduler {
  private readonly logger = new Logger(OrderExpirationScheduler.name);

  constructor(
    private readonly expirePendingOrdersUseCase: ExpirePendingOrdersUseCase,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async handleExpiredOrders(): Promise<void> {
    try {
      const count = await this.expirePendingOrdersUseCase.execute();
      if (count > 0) {
        this.logger.log(
          `Expirados ${count} pedido(s) pendente(s) sem pagamento PIX. Cotas liberadas.`,
        );
      }
    } catch (error) {
      this.logger.error('Erro ao expirar pedidos pendentes', error);
    }
  }
}
