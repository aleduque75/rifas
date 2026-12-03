import { Inject, Injectable } from '@nestjs/common';
import {
  IUserRepository,
  USER_REPOSITORY,
} from '../../../auth/domain/repositories/user.repository.interface';
import {
  IOrderRepository,
  ORDER_REPOSITORY,
} from '../../domain/repositories/order.repository.interface';
import { PublicTicketLookupItemDto } from '../dtos/order-response.dto';
import { OrderMapper } from '../../infrastructure/mappers/order.mapper';

@Injectable()
export class LookupTicketsUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository,
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
  ) {}

  async execute(query: string): Promise<PublicTicketLookupItemDto[]> {
    const trimmed = query.trim();

    if (trimmed.toUpperCase().startsWith('RF-')) {
      const byCode = await this.orderRepository.findByCode(trimmed);
      return byCode ? [OrderMapper.toPublicLookupItem(byCode)] : [];
    }

    const users = await this.userRepository.findByEmailOrPhone(trimmed);
    if (users.length === 0) {
      return [];
    }

    const orders = await this.orderRepository.findByUserIds(
      users.map((u) => u.id.toString()),
    );
    return orders.map(OrderMapper.toPublicLookupItem);
  }
}
