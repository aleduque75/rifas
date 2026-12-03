import { Inject, Injectable } from '@nestjs/common';
import {
  AdminDashboardMetrics,
  IOrderRepository,
  ORDER_REPOSITORY,
} from '../../domain/repositories/order.repository.interface';

@Injectable()
export class GetAdminDashboardUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository,
  ) {}

  async execute(): Promise<AdminDashboardMetrics> {
    return this.orderRepository.getAdminDashboardMetrics();
  }
}
