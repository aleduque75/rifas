import { Order } from '../entities/order.entity';
import { OrderStatus } from '../enums/order-status.enum';
import { Money } from '../../../raffles/domain/value-objects/money.vo';
import { OrderCode } from '../value-objects/order-code.vo';

export const ORDER_REPOSITORY = Symbol('ORDER_REPOSITORY');

export interface OrderWithDetails {
  order: Order;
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
}

export interface ReactivateApproveOrderParams {
  orderId: string;
  adminId: string;
  notes?: string;
  replaceUnavailableTickets: boolean;
}

export interface ReplacedTicketPair {
  original: number;
  replacement: number;
}

export interface ReactivateApproveOrderResult {
  order: OrderWithDetails;
  wasReactivated: boolean;
  replacedTickets: ReplacedTicketPair[];
}

export interface CreateTransactionalOrderParams {
  orderId: string;
  code: OrderCode;
  raffleId: string;
  userId: string;
  totalTickets: number;
  selectionMode: 'MANUAL' | 'RANDOM';
  requestedNumbers?: number[];
  quantity: number;
  totalAmount: Money;
  pixPayload: string;
  pixKeyUsed: string;
  pixTxId: string;
  expiresAt: Date;
}

export interface AdminDashboardMetrics {
  totalRevenueCents: number;
  pendingRevenueCents: number;
  paidOrdersCount: number;
  pendingOrdersCount: number;
  activeRafflesCount: number;
  totalRafflesCount: number;
  totalPaidTickets: number;
  totalReservedTickets: number;
  totalUsersCount: number;
}

export interface IOrderRepository {
  createWithTicketLock(
    params: CreateTransactionalOrderParams,
  ): Promise<OrderWithDetails>;
  findById(id: string): Promise<OrderWithDetails | null>;
  findByCode(code: string): Promise<OrderWithDetails | null>;
  findByUserId(userId: string): Promise<OrderWithDetails[]>;
  findByUserIds(userIds: string[]): Promise<OrderWithDetails[]>;
  findAllAdmin(filters?: {
    status?: OrderStatus;
    raffleId?: string;
    search?: string;
  }): Promise<OrderWithDetails[]>;
  approveOrder(order: Order): Promise<OrderWithDetails>;
  reactivateAndApproveOrder(
    params: ReactivateApproveOrderParams,
  ): Promise<ReactivateApproveOrderResult>;
  markPaymentNotified(order: Order): Promise<OrderWithDetails>;
  releaseOrder(order: Order): Promise<OrderWithDetails>;
  expireOverduePendingOrders(): Promise<number>;
  getAdminDashboardMetrics(): Promise<AdminDashboardMetrics>;
}
