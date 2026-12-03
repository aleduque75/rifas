import { Inject, Injectable } from '@nestjs/common';
import {
  ForbiddenError,
  NotFoundError,
} from '../../../../shared/domain/domain-error';
import { UserRole } from '../../../auth/domain/enums/user-role.enum';
import { GetPixSettingsUseCase } from '../../../settings/application/use-cases/get-pix-settings.use-case';
import {
  IOrderRepository,
  ORDER_REPOSITORY,
} from '../../domain/repositories/order.repository.interface';
import { IPixGenerator, PIX_GENERATOR } from '../ports/pix-generator.port';
import { OrderResponseDto } from '../dtos/order-response.dto';
import { OrderMapper } from '../../infrastructure/mappers/order.mapper';

@Injectable()
export class GetOrderByIdUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository,
    @Inject(PIX_GENERATOR)
    private readonly pixGenerator: IPixGenerator,
    private readonly getPixSettingsUseCase: GetPixSettingsUseCase,
  ) {}

  async execute(
    orderId: string,
    requesterId: string,
    requesterRole: UserRole,
  ): Promise<OrderResponseDto> {
    const found = await this.orderRepository.findById(orderId);
    if (!found) {
      throw new NotFoundError('Pedido não encontrado.', 'ORDER_NOT_FOUND');
    }

    if (
      requesterRole !== UserRole.ADMIN &&
      found.order.userId !== requesterId
    ) {
      throw new ForbiddenError(
        'Você não tem permissão para visualizar este pedido.',
        'ORDER_FORBIDDEN',
      );
    }

    const [qrCodeDataUrl, settings] = await Promise.all([
      this.pixGenerator.toQrCodeDataUrl(found.order.pixPayload),
      this.getPixSettingsUseCase.execute(),
    ]);

    return OrderMapper.toResponseDto(found, qrCodeDataUrl, settings);
  }
}
