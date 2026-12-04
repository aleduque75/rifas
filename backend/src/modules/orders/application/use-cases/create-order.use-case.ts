import { Inject, Injectable } from '@nestjs/common';
import {
  NotFoundError,
  ValidationError,
} from '../../../../shared/domain/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/unique-entity-id.vo';
import {
  IRaffleRepository,
  RAFFLE_REPOSITORY,
} from '../../../raffles/domain/repositories/raffle.repository.interface';
import { TicketNumber } from '../../../raffles/domain/value-objects/ticket-number.vo';
import { GetPixSettingsUseCase } from '../../../settings/application/use-cases/get-pix-settings.use-case';
import {
  IOrderRepository,
  ORDER_REPOSITORY,
} from '../../domain/repositories/order.repository.interface';
import { OrderCode } from '../../domain/value-objects/order-code.vo';
import { IPixGenerator, PIX_GENERATOR } from '../ports/pix-generator.port';
import {
  CreateOrderDto,
  TicketSelectionMode,
} from '../dtos/create-order.dto';
import { OrderResponseDto } from '../dtos/order-response.dto';
import { OrderMapper } from '../../infrastructure/mappers/order.mapper';
import { TelegramBotService } from '../../infrastructure/telegram/telegram-bot.service';

@Injectable()
export class CreateOrderUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository,
    @Inject(RAFFLE_REPOSITORY)
    private readonly raffleRepository: IRaffleRepository,
    @Inject(PIX_GENERATOR)
    private readonly pixGenerator: IPixGenerator,
    private readonly getPixSettingsUseCase: GetPixSettingsUseCase,
    private readonly telegramBotService: TelegramBotService,
  ) {}

  async execute(userId: string, dto: CreateOrderDto): Promise<OrderResponseDto> {
    const foundRaffle = await this.raffleRepository.findById(dto.raffleId);
    if (!foundRaffle) {
      throw new NotFoundError('Rifa não encontrada.', 'RAFFLE_NOT_FOUND');
    }
    const { raffle } = foundRaffle;

    let quantity: number;
    let requestedNumbers: number[] | undefined;

    if (dto.selectionMode === TicketSelectionMode.MANUAL) {
      if (!dto.selectedNumbers || dto.selectedNumbers.length === 0) {
        throw new ValidationError(
          'Selecione pelo menos um número na grade para continuar.',
          'MISSING_SELECTED_NUMBERS',
        );
      }
      const uniqueNumbers = Array.from(new Set(dto.selectedNumbers));
      // Validate each number through TicketNumber Value Object
      for (const n of uniqueNumbers) {
        TicketNumber.create(n, raffle.totalTickets);
      }
      requestedNumbers = uniqueNumbers;
      quantity = uniqueNumbers.length;
    } else {
      if (!dto.quantity || dto.quantity < 1) {
        throw new ValidationError(
          'Informe a quantidade de cotas aleatórias.',
          'MISSING_QUANTITY',
        );
      }
      quantity = dto.quantity;
    }

    raffle.assertCanAcceptOrder(quantity);

    const pricing = raffle.calculateOrderPrice(quantity);
    const pixSettings = await this.getPixSettingsUseCase.execute();

    const orderId = UniqueEntityId.create().toString();
    const orderCode = OrderCode.generate();
    const pixTxId = orderCode.toPixTxId();

    const generatedPix = await this.pixGenerator.generate({
      pixKey: pixSettings.pixKey.value,
      merchantName: pixSettings.merchantName,
      merchantCity: pixSettings.merchantCity,
      amountCents: pricing.finalTotal.cents,
      txId: pixTxId,
    });

    const expiresAt = new Date(
      Date.now() + pixSettings.expirationMinutes * 60 * 1000,
    );

    const created = await this.orderRepository.createWithTicketLock({
      orderId,
      code: orderCode,
      raffleId: raffle.id.toString(),
      userId,
      totalTickets: raffle.totalTickets,
      selectionMode: dto.selectionMode,
      requestedNumbers,
      quantity,
      totalAmount: pricing.finalTotal,
      pixPayload: generatedPix.payload,
      pixKeyUsed: pixSettings.pixKey.value,
      pixTxId: generatedPix.txId,
      expiresAt,
    });

    const response = OrderMapper.toResponseDto(
      created,
      generatedPix.qrCodeDataUrl,
      pixSettings,
    );

    void this.telegramBotService.notifyOrderCreated(response);

    return response;
  }
}
