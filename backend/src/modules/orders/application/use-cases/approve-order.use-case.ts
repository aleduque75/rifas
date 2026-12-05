import { Inject, Injectable } from '@nestjs/common';
import {
  IOrderRepository,
  ORDER_REPOSITORY,
} from '../../domain/repositories/order.repository.interface';
import { OrderResponseDto } from '../dtos/order-response.dto';
import { OrderMapper } from '../../infrastructure/mappers/order.mapper';

export interface ApproveOrderOptions {
  replaceUnavailableTickets?: boolean;
}

@Injectable()
export class ApproveOrderUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository,
  ) {}

  async execute(
    orderId: string,
    adminId: string,
    notes?: string,
    options?: ApproveOrderOptions,
  ): Promise<OrderResponseDto> {
    const result = await this.orderRepository.reactivateAndApproveOrder({
      orderId,
      adminId,
      notes,
      replaceUnavailableTickets: Boolean(options?.replaceUnavailableTickets),
    });

    const dto = OrderMapper.toResponseDto(result.order, '');
    dto.wasReactivated = result.wasReactivated;

    if (result.replacedTickets.length > 0) {
      dto.replacedTickets = result.replacedTickets.map((pair) => {
        const [originalFormatted, replacementFormatted] =
          OrderMapper.formatTicketNumbers(
            [pair.original, pair.replacement],
            result.order.raffle.totalTickets,
          );
        return { originalFormatted, replacementFormatted };
      });
    }

    return dto;
  }
}
