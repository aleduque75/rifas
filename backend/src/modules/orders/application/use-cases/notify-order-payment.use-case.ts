import { Inject, Injectable } from '@nestjs/common';
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../../shared/domain/domain-error';
import { UserRole } from '../../../auth/domain/enums/user-role.enum';
import { OrderStatus } from '../../domain/enums/order-status.enum';
import {
  IOrderRepository,
  ORDER_REPOSITORY,
} from '../../domain/repositories/order.repository.interface';
import { OrderMapper } from '../../infrastructure/mappers/order.mapper';
import {
  ReceiptFilePayload,
  TelegramBotService,
} from '../../infrastructure/telegram/telegram-bot.service';

const ALLOWED_RECEIPT_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

export interface NotifyOrderPaymentResult {
  notified: boolean;
  message: string;
  orderStatus: OrderStatus;
  paymentNotifiedAt: string | null;
}

@Injectable()
export class NotifyOrderPaymentUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository,
    private readonly telegramBotService: TelegramBotService,
  ) {}

  async execute(
    orderId: string,
    requesterId: string,
    requesterRole: UserRole,
    receiptFile?: ReceiptFilePayload,
    note?: string,
  ): Promise<NotifyOrderPaymentResult> {
    const found = await this.orderRepository.findById(orderId);
    if (!found) {
      throw new NotFoundError('Pedido não encontrado.', 'ORDER_NOT_FOUND');
    }

    if (
      requesterRole !== UserRole.ADMIN &&
      found.order.userId !== requesterId
    ) {
      throw new ForbiddenError(
        'Você não tem permissão para notificar este pedido.',
        'ORDER_FORBIDDEN',
      );
    }

    if (found.order.status === OrderStatus.PAID) {
      return {
        notified: true,
        message: 'Este pedido já foi aprovado e suas cotas estão confirmadas!',
        orderStatus: found.order.status,
        paymentNotifiedAt: found.order.paymentNotifiedAt
          ? found.order.paymentNotifiedAt.toISOString()
          : null,
      };
    }

    if (found.order.status === OrderStatus.CANCELLED) {
      throw new ValidationError(
        'Este pedido foi cancelado pelo administrador.',
        'ORDER_CANCELLED',
      );
    }

    if (receiptFile) {
      if (!ALLOWED_RECEIPT_MIME.has(receiptFile.mimetype)) {
        throw new ValidationError(
          'Formato de comprovante inválido. Envie uma imagem (JPG, PNG, WebP) ou PDF.',
          'INVALID_RECEIPT_TYPE',
        );
      }
      if (receiptFile.buffer.length > MAX_RECEIPT_BYTES) {
        throw new ValidationError(
          'O comprovante deve ter no máximo 5 MB.',
          'RECEIPT_TOO_LARGE',
        );
      }
    }

    found.order.markPaymentNotified();
    const updated = await this.orderRepository.markPaymentNotified(found.order);

    const orderDto = OrderMapper.toResponseDto(updated, '');
    const notified = await this.telegramBotService.notifyPaymentClaimed(
      orderDto,
      receiptFile,
      note,
    );

    const isExpired = updated.order.status === OrderStatus.EXPIRED;
    const message = isExpired
      ? notified
        ? 'Aviso enviado ao administrador! Como o prazo da reserva já havia expirado, o administrador vai conferir seu PIX e reativar suas cotas.'
        : 'Aviso registrado! Como o prazo da reserva já havia expirado, envie também o comprovante pelo WhatsApp para o administrador reativar suas cotas.'
      : notified
        ? 'Aviso enviado ao administrador! Sua reserva foi protegida contra expiração automática enquanto o PIX é conferido.'
        : 'Aviso registrado! Sua reserva foi protegida contra expiração automática. Aguarde a conferência do administrador ou envie o comprovante pelo WhatsApp.';

    return {
      notified,
      message,
      orderStatus: updated.order.status,
      paymentNotifiedAt: updated.order.paymentNotifiedAt
        ? updated.order.paymentNotifiedAt.toISOString()
        : null,
    };
  }
}
