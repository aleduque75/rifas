import { Entity } from '../../../../shared/domain/entity.base';
import { UniqueEntityId } from '../../../../shared/domain/unique-entity-id.vo';
import { ValidationError } from '../../../../shared/domain/domain-error';
import { Money } from '../value-objects/money.vo';
import { Slug } from '../value-objects/slug.vo';
import { RaffleStatus } from '../enums/raffle-status.enum';
import { RafflePackage } from './raffle-package.entity';

export interface RaffleProps {
  title: string;
  slug: Slug;
  description: string;
  prizeDescription: string;
  imageUrl: string | null;
  ticketPrice: Money;
  totalTickets: number;
  minTicketsPerOrder: number;
  maxTicketsPerOrder: number;
  status: RaffleStatus;
  drawDate: Date | null;
  winningNumber: number | null;
  winnerUserId: string | null;
  packages: RafflePackage[];
  createdAt: Date;
  updatedAt: Date;
}

export interface PriceCalculationResult {
  regularTotal: Money;
  finalTotal: Money;
  discountCents: number;
  appliedPackage: RafflePackage | null;
}

export class Raffle extends Entity<RaffleProps> {
  private constructor(props: RaffleProps, id?: UniqueEntityId) {
    super(props, id);
  }

  public static create(
    params: {
      title: string;
      slug?: Slug;
      description: string;
      prizeDescription: string;
      imageUrl?: string | null;
      ticketPrice: Money;
      totalTickets: number;
      minTicketsPerOrder?: number;
      maxTicketsPerOrder?: number;
      status?: RaffleStatus;
      drawDate?: Date | null;
      winningNumber?: number | null;
      winnerUserId?: string | null;
      packages?: RafflePackage[];
      createdAt?: Date;
      updatedAt?: Date;
    },
    id?: UniqueEntityId,
  ): Raffle {
    const title = params.title.trim();
    if (title.length < 3) {
      throw new ValidationError(
        'O título da rifa deve ter pelo menos 3 caracteres.',
        'INVALID_RAFFLE_TITLE',
      );
    }
    if (params.ticketPrice.cents <= 0) {
      throw new ValidationError(
        'O valor da cota deve ser maior que R$ 0,00.',
        'INVALID_TICKET_PRICE',
      );
    }
    if (
      !Number.isInteger(params.totalTickets) ||
      params.totalTickets < 10 ||
      params.totalTickets > 100000
    ) {
      throw new ValidationError(
        'Total de cotas deve ser um número inteiro entre 10 e 100.000.',
        'INVALID_TOTAL_TICKETS',
      );
    }

    const minTicketsPerOrder = params.minTicketsPerOrder ?? 1;
    const maxTicketsPerOrder = params.maxTicketsPerOrder ?? 50;

    if (minTicketsPerOrder < 1 || maxTicketsPerOrder < minTicketsPerOrder) {
      throw new ValidationError(
        'Limites mínimo/máximo de cotas por pedido inválidos.',
        'INVALID_TICKET_LIMITS',
      );
    }

    const packages = (params.packages ?? []).sort(
      (a, b) => a.quantity - b.quantity,
    );
    const seenQuantities = new Set<number>();
    for (const pkg of packages) {
      if (pkg.quantity > params.totalTickets) {
        throw new ValidationError(
          `Pacote "${pkg.name}" excede o total de cotas da rifa.`,
          'PACKAGE_EXCEEDS_TOTAL_TICKETS',
        );
      }
      if (seenQuantities.has(pkg.quantity)) {
        throw new ValidationError(
          `Quantidade duplicada (${pkg.quantity}) nos pacotes promocionais.`,
          'DUPLICATE_PACKAGE_QUANTITY',
        );
      }
      seenQuantities.add(pkg.quantity);
    }

    const now = new Date();
    return new Raffle(
      {
        title,
        slug: params.slug ?? Slug.fromText(title),
        description: params.description.trim(),
        prizeDescription: params.prizeDescription.trim(),
        imageUrl: params.imageUrl?.trim() || null,
        ticketPrice: params.ticketPrice,
        totalTickets: params.totalTickets,
        minTicketsPerOrder,
        maxTicketsPerOrder,
        status: params.status ?? RaffleStatus.ACTIVE,
        drawDate: params.drawDate ?? null,
        winningNumber: params.winningNumber ?? null,
        winnerUserId: params.winnerUserId ?? null,
        packages,
        createdAt: params.createdAt ?? now,
        updatedAt: params.updatedAt ?? now,
      },
      id,
    );
  }

  public assertCanAcceptOrder(quantity: number): void {
    if (this.props.status !== RaffleStatus.ACTIVE) {
      throw new ValidationError(
        'Esta rifa não está ativa para novas reservas no momento.',
        'RAFFLE_NOT_ACTIVE',
      );
    }
    if (quantity < this.props.minTicketsPerOrder) {
      throw new ValidationError(
        `A quantidade mínima por pedido é ${this.props.minTicketsPerOrder} cota(s).`,
        'MIN_TICKETS_NOT_REACHED',
      );
    }
    if (quantity > this.props.maxTicketsPerOrder) {
      throw new ValidationError(
        `A quantidade máxima por pedido é ${this.props.maxTicketsPerOrder} cota(s).`,
        'MAX_TICKETS_EXCEEDED',
      );
    }
  }

  public calculateOrderPrice(quantity: number): PriceCalculationResult {
    const regularTotal = this.props.ticketPrice.multiply(quantity);

    const exactPackage = this.props.packages.find(
      (pkg) => pkg.quantity === quantity,
    );
    if (exactPackage && exactPackage.totalPrice.cents < regularTotal.cents) {
      return {
        regularTotal,
        finalTotal: exactPackage.totalPrice,
        discountCents: regularTotal.cents - exactPackage.totalPrice.cents,
        appliedPackage: exactPackage,
      };
    }

    return {
      regularTotal,
      finalTotal: regularTotal,
      discountCents: 0,
      appliedPackage: null,
    };
  }

  public finishWithWinner(winningNumber: number, winnerUserId: string): void {
    if (this.props.status === RaffleStatus.FINISHED) {
      throw new ValidationError(
        'Esta rifa já foi sorteada e finalizada.',
        'RAFFLE_ALREADY_FINISHED',
      );
    }
    if (winningNumber < 1 || winningNumber > this.props.totalTickets) {
      throw new ValidationError(
        'Número sorteado fora do intervalo da rifa.',
        'INVALID_WINNING_NUMBER',
      );
    }
    this.props.winningNumber = winningNumber;
    this.props.winnerUserId = winnerUserId;
    this.props.status = RaffleStatus.FINISHED;
    this.props.updatedAt = new Date();
  }

  public resetHistory(activateImmediately = true): void {
    this.props.winningNumber = null;
    this.props.winnerUserId = null;
    if (activateImmediately) {
      this.props.status = RaffleStatus.ACTIVE;
    } else if (
      this.props.status === RaffleStatus.FINISHED ||
      this.props.status === RaffleStatus.CANCELLED
    ) {
      this.props.status = RaffleStatus.PAUSED;
    }
    this.props.updatedAt = new Date();
  }

  public formatTicketNumber(num: number): string {
    const padLength = Math.max(3, String(this.props.totalTickets).length);
    return String(num).padStart(padLength, '0');
  }

  public get title(): string {
    return this.props.title;
  }

  public get slug(): Slug {
    return this.props.slug;
  }

  public get description(): string {
    return this.props.description;
  }

  public get prizeDescription(): string {
    return this.props.prizeDescription;
  }

  public get imageUrl(): string | null {
    return this.props.imageUrl;
  }

  public get ticketPrice(): Money {
    return this.props.ticketPrice;
  }

  public get totalTickets(): number {
    return this.props.totalTickets;
  }

  public get minTicketsPerOrder(): number {
    return this.props.minTicketsPerOrder;
  }

  public get maxTicketsPerOrder(): number {
    return this.props.maxTicketsPerOrder;
  }

  public get status(): RaffleStatus {
    return this.props.status;
  }

  public get drawDate(): Date | null {
    return this.props.drawDate;
  }

  public get winningNumber(): number | null {
    return this.props.winningNumber;
  }

  public get winnerUserId(): string | null {
    return this.props.winnerUserId;
  }

  public get packages(): RafflePackage[] {
    return [...this.props.packages];
  }

  public get createdAt(): Date {
    return this.props.createdAt;
  }

  public get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
