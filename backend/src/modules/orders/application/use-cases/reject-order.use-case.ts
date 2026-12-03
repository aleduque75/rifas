import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '../../../../shared/domain/domain-error';
import {
  IOrderRepository,
  ORDER_REPOSITORY,
} from '../../domain/repositories/order.repository.interface';
import { OrderResponseDto } from '../dtos/order-response.dto';
import { OrderMapper } from '../../infrastructure/mappers/order.mapper';

@Injectable()
export class RejectOrderUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository,
  ) {}

  async execute(
    orderId: string,
    adminId: string,
    notes?: string,
  ): Promise<OrderResponseDto> {
    const found = await this.orderRepository.findById(orderId);
    if (!found) {
      throw new NotFoundError('Pedido não encontrado.', 'ORDER_NOT_FOUND');
    }

    found.order.cancel(adminId, notes);
    const updated = await this.orderRepository.releaseOrder(found.order);
    return OrderMapper.toResponseDto(updated, '');
  }
}
