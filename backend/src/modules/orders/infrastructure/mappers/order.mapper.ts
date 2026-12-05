import { Order as PrismaOrder } from '@prisma/client';
import { UniqueEntityId } from '../../../../shared/domain/unique-entity-id.vo';
import { Money } from '../../../raffles/domain/value-objects/money.vo';
import { Order } from '../../domain/entities/order.entity';
import { OrderCode } from '../../domain/value-objects/order-code.vo';
import { OrderStatus } from '../../domain/enums/order-status.enum';
import { OrderWithDetails } from '../../domain/repositories/order.repository.interface';
import {
  OrderResponseDto,
  PublicTicketLookupItemDto,
} from '../../application/dtos/order-response.dto';
import { PixSettings } from '../../../settings/domain/entities/pix-settings.entity';

type PrismaOrderWithRelations = PrismaOrder & {
  raffle: {
    id: string;
    title: string;
    slug: string;
    totalTickets: number;
    imageUrl: string | null;
    status?: string;
  };
  user: {
    id: string;
    name: string;
    email: string;
    phone: string;
  };
};

export class OrderMapper {
  public static toDomain(raw: PrismaOrder): Order {
    return Order.create(
      {
        code: OrderCode.create(raw.code),
        raffleId: raw.raffleId,
        userId: raw.userId,
        ticketNumbers: raw.ticketNumbers,
        totalAmount: Money.fromCents(raw.totalAmountCents),
        status: raw.status as unknown as OrderStatus,
        pixPayload: raw.pixPayload,
        pixKeyUsed: raw.pixKeyUsed,
        pixTxId: raw.pixTxId,
        expiresAt: raw.expiresAt,
        paymentNotifiedAt: raw.paymentNotifiedAt,
        paidAt: raw.paidAt,
        approvedById: raw.approvedById,
        adminNotes: raw.adminNotes,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      UniqueEntityId.create(raw.id),
    );
  }

  public static toDetails(raw: PrismaOrderWithRelations): OrderWithDetails {
    return {
      order: OrderMapper.toDomain(raw),
      raffle: raw.raffle,
      user: raw.user,
    };
  }

  public static formatTicketNumbers(
    numbers: number[],
    totalTickets: number,
  ): string[] {
    const padLength = Math.max(3, String(totalTickets).length);
    return numbers.map((n) => String(n).padStart(padLength, '0'));
  }

  public static toResponseDto(
    details: OrderWithDetails,
    qrCodeDataUrl: string,
    settings?: PixSettings,
  ): OrderResponseDto {
    const { order, raffle, user } = details;
    return {
      id: order.id.toString(),
      code: order.code.value,
      status: order.status,
      quantity: order.quantity,
      ticketNumbers: order.ticketNumbers,
      ticketNumbersFormatted: OrderMapper.formatTicketNumbers(
        order.ticketNumbers,
        raffle.totalTickets,
      ),
      totalAmountCents: order.totalAmount.cents,
      totalAmountReais: order.totalAmount.reais,
      pixPayload: order.pixPayload,
      pixQrCodeDataUrl: qrCodeDataUrl,
      pixKeyUsed: order.pixKeyUsed,
      pixTxId: order.pixTxId,
      expiresAt: order.expiresAt.toISOString(),
      paymentNotifiedAt: order.paymentNotifiedAt
        ? order.paymentNotifiedAt.toISOString()
        : null,
      paidAt: order.paidAt ? order.paidAt.toISOString() : null,
      adminNotes: order.adminNotes,
      createdAt: order.createdAt.toISOString(),
      raffle: {
        id: raffle.id,
        title: raffle.title,
        slug: raffle.slug,
        imageUrl: raffle.imageUrl,
      },
      buyer: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
      },
      paymentMeta: settings
        ? {
            merchantName: settings.merchantName,
            merchantCity: settings.merchantCity,
            whatsappSupport: settings.whatsappSupport,
            paymentInstructions: settings.paymentInstructions,
          }
        : undefined,
    };
  }

  public static toPublicLookupItem(
    details: OrderWithDetails,
  ): PublicTicketLookupItemDto {
    const nameParts = details.user.name.trim().split(/\s+/);
    const buyerNameMasked =
      nameParts.length > 1
        ? `${nameParts[0]} ${nameParts[nameParts.length - 1][0]}.`
        : nameParts[0];

    return {
      orderCode: details.order.code.value,
      status: details.order.status,
      raffleTitle: details.raffle.title,
      raffleSlug: details.raffle.slug,
      buyerNameMasked,
      ticketNumbersFormatted: OrderMapper.formatTicketNumbers(
        details.order.ticketNumbers,
        details.raffle.totalTickets,
      ),
      totalAmountReais: details.order.totalAmount.reais,
      createdAt: details.order.createdAt.toISOString(),
    };
  }
}
