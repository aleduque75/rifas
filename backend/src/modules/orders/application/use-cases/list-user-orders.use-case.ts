import { Inject, Injectable } from '@nestjs/common';
import {
  IOrderRepository,
  ORDER_REPOSITORY,
} from '../../domain/repositories/order.repository.interface';
import { IPixGenerator, PIX_GENERATOR } from '../ports/pix-generator.port';
import { OrderResponseDto } from '../dtos/order-response.dto';
import { OrderMapper } from '../../infrastructure/mappers/order.mapper';

@Injectable()
export class ListUserOrdersUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository,
    @Inject(PIX_GENERATOR)
    private readonly pixGenerator: IPixGenerator,
  ) {}

  async execute(userId: string): Promise<OrderResponseDto[]> {
    const orders = await this.orderRepository.findByUserId(userId);
    return Promise.all(
      orders.map(async (item) => {
        const qr = await this.pixGenerator.toQrCodeDataUrl(
          item.order.pixPayload,
        );
        return OrderMapper.toResponseDto(item, qr);
      }),
    );
  }
}
