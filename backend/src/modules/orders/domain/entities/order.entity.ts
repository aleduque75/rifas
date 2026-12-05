import { Entity } from '../../../../shared/domain/entity.base';
import { UniqueEntityId } from '../../../../shared/domain/unique-entity-id.vo';
import { ValidationError } from '../../../../shared/domain/domain-error';
import { Money } from '../../../raffles/domain/value-objects/money.vo';
import { OrderStatus } from '../enums/order-status.enum';
import { OrderCode } from '../value-objects/order-code.vo';

export interface OrderProps {
  code: OrderCode;
  raffleId: string;
  userId: string;
  ticketNumbers: number[];
  quantity: number;
  totalAmount: Money;
  status: OrderStatus;
  pixPayload: string;
  pixKeyUsed: string;
  pixTxId: string;
  expiresAt: Date;
  paymentNotifiedAt: Date | null;
  paidAt: Date | null;
  approvedById: string | null;
  adminNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class Order extends Entity<OrderProps> {
  private constructor(props: OrderProps, id?: UniqueEntityId) {
    super(props, id);
  }

  public static create(
    params: {
      code?: OrderCode;
      raffleId: string;
      userId: string;
      ticketNumbers: number[];
      totalAmount: Money;
      status?: OrderStatus;
      pixPayload: string;
      pixKeyUsed: string;
      pixTxId: string;
      expiresAt: Date;
      paymentNotifiedAt?: Date | null;
      paidAt?: Date | null;
      approvedById?: string | null;
      adminNotes?: string | null;
      createdAt?: Date;
      updatedAt?: Date;
    },
    id?: UniqueEntityId,
  ): Order {
    if (!params.ticketNumbers || params.ticketNumbers.length === 0) {
      throw new ValidationError(
        'Um pedido deve conter pelo menos 1 cota.',
        'EMPTY_ORDER_TICKETS',
      );
    }

    const sortedNumbers = [...params.ticketNumbers].sort((a, b) => a - b);
    const now = new Date();

    return new Order(
      {
        code: params.code ?? OrderCode.generate(),
        raffleId: params.raffleId,
        userId: params.userId,
        ticketNumbers: sortedNumbers,
        quantity: sortedNumbers.length,
        totalAmount: params.totalAmount,
        status: params.status ?? OrderStatus.PENDING,
        pixPayload: params.pixPayload,
        pixKeyUsed: params.pixKeyUsed,
        pixTxId: params.pixTxId,
        expiresAt: params.expiresAt,
        paymentNotifiedAt: params.paymentNotifiedAt ?? null,
        paidAt: params.paidAt ?? null,
        approvedById: params.approvedById ?? null,
        adminNotes: params.adminNotes ?? null,
        createdAt: params.createdAt ?? now,
        updatedAt: params.updatedAt ?? now,
      },
      id,
    );
  }

  public approve(adminId: string, notes?: string): void {
    if (this.props.status === OrderStatus.PAID) {
      throw new ValidationError(
        'Este pedido já foi aprovado anteriormente.',
        'ORDER_ALREADY_PAID',
      );
    }
    if (this.props.status !== OrderStatus.PENDING) {
      throw new ValidationError(
        `Apenas pedidos PENDENTES podem ser aprovados diretamente. Status atual: ${this.props.status}.`,
        'ORDER_NOT_PENDING',
      );
    }
    const now = new Date();
    this.props.status = OrderStatus.PAID;
    this.props.paidAt = now;
    this.props.approvedById = adminId;
    this.props.adminNotes = notes?.trim() || null;
    this.props.updatedAt = now;
  }

  public reactivateAndApprove(
    adminId: string,
    finalTicketNumbers: number[],
    notes?: string,
  ): void {
    if (this.props.status === OrderStatus.PAID) {
      throw new ValidationError(
        'Este pedido já foi aprovado anteriormente.',
        'ORDER_ALREADY_PAID',
      );
    }
    if (
      this.props.status !== OrderStatus.EXPIRED &&
      this.props.status !== OrderStatus.CANCELLED
    ) {
      throw new ValidationError(
        `Apenas pedidos EXPIRADOS ou CANCELADOS podem ser reativados. Status atual: ${this.props.status}.`,
        'ORDER_NOT_REACTIVABLE',
      );
    }
    if (finalTicketNumbers.length !== this.props.quantity) {
      throw new ValidationError(
        `A quantidade de cotas reativadas (${finalTicketNumbers.length}) deve corresponder à quantidade do pedido (${this.props.quantity}).`,
        'INVALID_TICKET_COUNT',
      );
    }

    const now = new Date();
    this.props.ticketNumbers = [...finalTicketNumbers].sort((a, b) => a - b);
    this.props.status = OrderStatus.PAID;
    this.props.paidAt = now;
    this.props.approvedById = adminId;
    this.props.adminNotes = notes?.trim() || null;
    this.props.updatedAt = now;
  }

  public markPaymentNotified(now = new Date()): void {
    if (this.props.status === OrderStatus.PAID) {
      return;
    }
    if (this.props.status === OrderStatus.CANCELLED) {
      throw new ValidationError(
        'Este pedido foi cancelado pelo administrador.',
        'ORDER_CANCELLED',
      );
    }
    this.props.paymentNotifiedAt = now;
    this.props.updatedAt = now;
  }

  public cancel(adminId: string, notes?: string): void {
    if (this.props.status !== OrderStatus.PENDING) {
      throw new ValidationError(
        `Apenas pedidos PENDENTES podem ser cancelados. Status atual: ${this.props.status}.`,
        'ORDER_NOT_PENDING',
      );
    }
    this.props.status = OrderStatus.CANCELLED;
    this.props.approvedById = adminId;
    this.props.adminNotes = notes?.trim() || null;
    this.props.updatedAt = new Date();
  }

  public markExpired(): void {
    if (
      this.props.status !== OrderStatus.PENDING ||
      this.props.paymentNotifiedAt !== null
    ) {
      return;
    }
    this.props.status = OrderStatus.EXPIRED;
    this.props.updatedAt = new Date();
  }

  public isExpired(now = new Date()): boolean {
    return (
      this.props.status === OrderStatus.PENDING &&
      this.props.paymentNotifiedAt === null &&
      now > this.props.expiresAt
    );
  }

  public get code(): OrderCode {
    return this.props.code;
  }

  public get raffleId(): string {
    return this.props.raffleId;
  }

  public get userId(): string {
    return this.props.userId;
  }

  public get ticketNumbers(): number[] {
    return [...this.props.ticketNumbers];
  }

  public get quantity(): number {
    return this.props.quantity;
  }

  public get totalAmount(): Money {
    return this.props.totalAmount;
  }

  public get status(): OrderStatus {
    return this.props.status;
  }

  public get pixPayload(): string {
    return this.props.pixPayload;
  }

  public get pixKeyUsed(): string {
    return this.props.pixKeyUsed;
  }

  public get pixTxId(): string {
    return this.props.pixTxId;
  }

  public get expiresAt(): Date {
    return this.props.expiresAt;
  }

  public get paymentNotifiedAt(): Date | null {
    return this.props.paymentNotifiedAt;
  }

  public get paidAt(): Date | null {
    return this.props.paidAt;
  }

  public get approvedById(): string | null {
    return this.props.approvedById;
  }

  public get adminNotes(): string | null {
    return this.props.adminNotes;
  }

  public get createdAt(): Date {
    return this.props.createdAt;
  }

  public get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
