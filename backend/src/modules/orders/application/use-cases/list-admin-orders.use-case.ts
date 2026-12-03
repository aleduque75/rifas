import { Inject, Injectable } from '@nestjs/common';
import { OrderStatus } from '../../domain/enums/order-status.enum';
import {
  IOrderRepository,
  ORDER_REPOSITORY,
} from '../../domain/repositories/order.repository.interface';
import { OrderResponseDto } from '../dtos/order-response.dto';
import { OrderMapper } from '../../infrastructure/mappers/order.mapper';

@Injectable()
export class ListAdminOrdersUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository,
  ) {}

  async execute(filters?: {
    status?: OrderStatus;
    raffleId?: string;
    search?: string;
  }): Promise<OrderResponseDto[]> {
    const orders = await this.orderRepository.findAllAdmin(filters);
    return orders.map((item) => OrderMapper.toResponseDto(item, ''));
  }
}
