import { Injectable } from '@nestjs/common';
import { randomInt } from 'crypto';
import {
  OrderStatus as PrismaOrderStatus,
  Prisma,
  RaffleStatus as PrismaRaffleStatus,
  TicketStatus as PrismaTicketStatus,
} from '@prisma/client';
import { PrismaService } from '../../../../infrastructure/database/prisma.service';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../../../shared/domain/domain-error';
import {
  AdminDashboardMetrics,
  CreateTransactionalOrderParams,
  IOrderRepository,
  OrderWithDetails,
  ReactivateApproveOrderParams,
  ReactivateApproveOrderResult,
  ReplacedTicketPair,
} from '../../domain/repositories/order.repository.interface';
import { Order } from '../../domain/entities/order.entity';
import { OrderStatus } from '../../domain/enums/order-status.enum';
import { OrderMapper } from '../mappers/order.mapper';

const ORDER_INCLUDE = {
  raffle: {
    select: {
      id: true,
      title: true,
      slug: true,
      totalTickets: true,
      imageUrl: true,
      status: true,
    },
  },
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
    },
  },
} as const;

@Injectable()
export class PrismaOrderRepository implements IOrderRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createWithTicketLock(
    params: CreateTransactionalOrderParams,
  ): Promise<OrderWithDetails> {
    try {
      const created = await this.prisma.$transaction(
        async (tx) => {
          // 1. Release expired pending orders (that haven't notified payment) for this raffle before checking availability
          const now = new Date();
          const expiredOrders = await tx.order.findMany({
            where: {
              raffleId: params.raffleId,
              status: PrismaOrderStatus.PENDING,
              paymentNotifiedAt: null,
              expiresAt: { lt: now },
            },
            select: { id: true },
          });

          if (expiredOrders.length > 0) {
            const expiredIds = expiredOrders.map((o) => o.id);
            await tx.raffleTicket.deleteMany({
              where: { orderId: { in: expiredIds } },
            });
            await tx.order.updateMany({
              where: { id: { in: expiredIds } },
              data: { status: PrismaOrderStatus.EXPIRED },
            });
          }

          // 2. Determine target numbers (MANUAL or RANDOM)
          let chosenNumbers: number[];

          if (params.selectionMode === 'MANUAL') {
            const uniqueNumbers = Array.from(
              new Set(params.requestedNumbers ?? []),
            ).sort((a, b) => a - b);

            const occupied = await tx.raffleTicket.findMany({
              where: {
                raffleId: params.raffleId,
                number: { in: uniqueNumbers },
              },
              select: { number: true },
            });

            if (occupied.length > 0) {
              const conflictNums = occupied.map((t) => t.number).join(', ');
              throw new ConflictError(
                `Os seguintes números já foram reservados ou pagos: ${conflictNums}. Escolha outros números.`,
                'TICKETS_UNAVAILABLE',
              );
            }
            chosenNumbers = uniqueNumbers;
          } else {
            const occupiedRows = await tx.raffleTicket.findMany({
              where: { raffleId: params.raffleId },
              select: { number: true },
            });
            const occupiedSet = new Set(occupiedRows.map((r) => r.number));

            const available: number[] = [];
            for (let n = 1; n <= params.totalTickets; n++) {
              if (!occupiedSet.has(n)) {
                available.push(n);
              }
            }

            if (available.length < params.quantity) {
              throw new ConflictError(
                `Restam apenas ${available.length} cota(s) disponível(is) nesta rifa.`,
                'INSUFFICIENT_AVAILABLE_TICKETS',
              );
            }

            // Cryptographically fair partial Fisher-Yates shuffle
            chosenNumbers = [];
            for (let i = 0; i < params.quantity; i++) {
              const randIdx = randomInt(i, available.length);
              const tmp = available[i];
              available[i] = available[randIdx];
              available[randIdx] = tmp;
              chosenNumbers.push(available[i]);
            }
            chosenNumbers.sort((a, b) => a - b);
          }

          if (chosenNumbers.length === 0) {
            throw new ValidationError(
              'Nenhuma cota selecionada.',
              'EMPTY_SELECTION',
            );
          }

          // 3. Create Order + Lock RaffleTickets atomically (unique constraint prevents race conditions)
          const order = await tx.order.create({
            data: {
              id: params.orderId,
              code: params.code.value,
              raffleId: params.raffleId,
              userId: params.userId,
              ticketNumbers: chosenNumbers,
              quantity: chosenNumbers.length,
              totalAmountCents: params.totalAmount.cents,
              status: PrismaOrderStatus.PENDING,
              pixPayload: params.pixPayload,
              pixKeyUsed: params.pixKeyUsed,
              pixTxId: params.pixTxId,
              expiresAt: params.expiresAt,
              activeTickets: {
                createMany: {
                  data: chosenNumbers.map((number) => ({
                    raffleId: params.raffleId,
                    number,
                    status: PrismaTicketStatus.RESERVED,
                  })),
                },
              },
            },
            include: ORDER_INCLUDE,
          });

          return order;
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
          timeout: 15000,
        },
      );

      return OrderMapper.toDetails(created);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictError(
          'Um ou mais números escolhidos acabaram de ser reservados por outro participante. Atualize a grade e tente novamente.',
          'TICKET_CONCURRENCY_CONFLICT',
        );
      }
      throw error;
    }
  }

  async findById(id: string): Promise<OrderWithDetails | null> {
    const raw = await this.prisma.order.findUnique({
      where: { id },
      include: ORDER_INCLUDE,
    });
    return raw ? OrderMapper.toDetails(raw) : null;
  }

  async findByCode(code: string): Promise<OrderWithDetails | null> {
    const raw = await this.prisma.order.findUnique({
      where: { code: code.trim().toUpperCase() },
      include: ORDER_INCLUDE,
    });
    return raw ? OrderMapper.toDetails(raw) : null;
  }

  async findByUserId(userId: string): Promise<OrderWithDetails[]> {
    const rows = await this.prisma.order.findMany({
      where: { userId },
      include: ORDER_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(OrderMapper.toDetails);
  }

  async findByUserIds(userIds: string[]): Promise<OrderWithDetails[]> {
    if (userIds.length === 0) return [];
    const rows = await this.prisma.order.findMany({
      where: { userId: { in: userIds } },
      include: ORDER_INCLUDE,
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return rows.map(OrderMapper.toDetails);
  }

  async findAllAdmin(filters?: {
    status?: OrderStatus;
    raffleId?: string;
    search?: string;
  }): Promise<OrderWithDetails[]> {
    const where: Prisma.OrderWhereInput = {};
    if (filters?.status) {
      where.status = filters.status as unknown as PrismaOrderStatus;
    }
    if (filters?.raffleId) {
      where.raffleId = filters.raffleId;
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim();
      where.OR = [
        { code: { contains: q, mode: 'insensitive' } },
        { user: { name: { contains: q, mode: 'insensitive' } } },
        { user: { email: { contains: q, mode: 'insensitive' } } },
        { user: { phone: { contains: q.replace(/\D/g, '') || q } } },
      ];
    }

    const rows = await this.prisma.order.findMany({
      where,
      include: ORDER_INCLUDE,
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return rows.map(OrderMapper.toDetails);
  }

  async approveOrder(order: Order): Promise<OrderWithDetails> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const orderId = order.id.toString();

      await tx.raffleTicket.updateMany({
        where: { orderId },
        data: { status: PrismaTicketStatus.PAID },
      });

      return tx.order.update({
        where: { id: orderId },
        data: {
          status: PrismaOrderStatus.PAID,
          paidAt: order.paidAt,
          approvedById: order.approvedById,
          adminNotes: order.adminNotes,
        },
        include: ORDER_INCLUDE,
      });
    });

    return OrderMapper.toDetails(updated);
  }

  async reactivateAndApproveOrder(
    params: ReactivateApproveOrderParams,
  ): Promise<ReactivateApproveOrderResult> {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const current = await tx.order.findUnique({
            where: { id: params.orderId },
            include: ORDER_INCLUDE,
          });

          if (!current) {
            throw new NotFoundError('Pedido não encontrado.', 'ORDER_NOT_FOUND');
          }

          const domainOrder = OrderMapper.toDomain(current);

          if (current.status === PrismaOrderStatus.PAID) {
            throw new ValidationError(
              'Este pedido já foi aprovado anteriormente.',
              'ORDER_ALREADY_PAID',
            );
          }

          // Standard approval flow for PENDING orders
          if (current.status === PrismaOrderStatus.PENDING) {
            domainOrder.approve(params.adminId, params.notes);

            await tx.raffleTicket.updateMany({
              where: { orderId: current.id },
              data: { status: PrismaTicketStatus.PAID },
            });

            const updated = await tx.order.update({
              where: { id: current.id },
              data: {
                status: PrismaOrderStatus.PAID,
                paidAt: domainOrder.paidAt,
                approvedById: domainOrder.approvedById,
                adminNotes: domainOrder.adminNotes,
              },
              include: ORDER_INCLUDE,
            });

            return {
              order: OrderMapper.toDetails(updated),
              wasReactivated: false,
              replacedTickets: [],
            };
          }

          // Reactivation flow for EXPIRED or CANCELLED orders
          if (
            current.raffle.status === PrismaRaffleStatus.FINISHED ||
            current.raffle.status === PrismaRaffleStatus.CANCELLED
          ) {
            throw new ValidationError(
              'Não é possível reativar um pedido de uma rifa já encerrada ou cancelada.',
              'RAFFLE_CLOSED',
            );
          }

          // Release any overdue unnotified pending orders on this raffle first
          const now = new Date();
          const overdueOthers = await tx.order.findMany({
            where: {
              raffleId: current.raffleId,
              status: PrismaOrderStatus.PENDING,
              paymentNotifiedAt: null,
              expiresAt: { lt: now },
            },
            select: { id: true },
          });

          if (overdueOthers.length > 0) {
            const overdueIds = overdueOthers.map((o) => o.id);
            await tx.raffleTicket.deleteMany({
              where: { orderId: { in: overdueIds } },
            });
            await tx.order.updateMany({
              where: { id: { in: overdueIds } },
              data: { status: PrismaOrderStatus.EXPIRED },
            });
          }

          // Remove any leftover ticket rows linked to this order (defensive)
          await tx.raffleTicket.deleteMany({
            where: { orderId: current.id },
          });

          const occupiedRows = await tx.raffleTicket.findMany({
            where: { raffleId: current.raffleId },
            select: { number: true },
          });
          const occupiedSet = new Set(occupiedRows.map((r) => r.number));

          const keptNumbers: number[] = [];
          const conflictNumbers: number[] = [];

          for (const num of current.ticketNumbers) {
            if (occupiedSet.has(num)) {
              conflictNumbers.push(num);
            } else {
              keptNumbers.push(num);
            }
          }

          if (conflictNumbers.length > 0 && !params.replaceUnavailableTickets) {
            const formattedConflicts = OrderMapper.formatTicketNumbers(
              conflictNumbers,
              current.raffle.totalTickets,
            )
              .map((n) => `#${n}`)
              .join(', ');

            throw new ConflictError(
              `Não foi possível manter todas as cotas originais porque ${formattedConflicts} já ${
                conflictNumbers.length === 1
                  ? 'foi reservada ou paga'
                  : 'foram reservadas ou pagas'
              } por outro participante. Ative a substituição automática para aprovar com novos números livres.`,
              'EXPIRED_ORDER_TICKETS_CONFLICT',
            );
          }

          const replacedTickets: ReplacedTicketPair[] = [];
          const replacementNumbers: number[] = [];

          if (conflictNumbers.length > 0) {
            const keptSet = new Set(keptNumbers);
            const available: number[] = [];
            for (let n = 1; n <= current.raffle.totalTickets; n++) {
              if (!occupiedSet.has(n) && !keptSet.has(n)) {
                available.push(n);
              }
            }

            if (available.length < conflictNumbers.length) {
              throw new ConflictError(
                `Restam apenas ${available.length} cota(s) disponível(is) nesta rifa para substituir as ${conflictNumbers.length} cota(s) ocupadas.`,
                'INSUFFICIENT_AVAILABLE_TICKETS',
              );
            }

            for (let i = 0; i < conflictNumbers.length; i++) {
              const randIdx = randomInt(i, available.length);
              const tmp = available[i];
              available[i] = available[randIdx];
              available[randIdx] = tmp;
              replacementNumbers.push(available[i]);
            }
            replacementNumbers.sort((a, b) => a - b);

            for (let i = 0; i < conflictNumbers.length; i++) {
              replacedTickets.push({
                original: conflictNumbers[i],
                replacement: replacementNumbers[i],
              });
            }
          }

          const finalNumbers = [...keptNumbers, ...replacementNumbers].sort(
            (a, b) => a - b,
          );

          const prevStatusLabel =
            current.status === PrismaOrderStatus.EXPIRED
              ? 'expirado'
              : 'cancelado';
          const autoAuditParts = [`Reativado de pedido ${prevStatusLabel}`];
          if (replacedTickets.length > 0) {
            const formattedPairs = replacedTickets
              .map((pair) => {
                const [origFmt, replFmt] = OrderMapper.formatTicketNumbers(
                  [pair.original, pair.replacement],
                  current.raffle.totalTickets,
                );
                return `#${origFmt}→#${replFmt}`;
              })
              .join(', ');
            autoAuditParts.push(`cotas substituídas: ${formattedPairs}`);
          }
          const auditSuffix = `[${autoAuditParts.join('; ')}]`;
          const finalNotes = params.notes?.trim()
            ? `${params.notes.trim()} ${auditSuffix}`
            : auditSuffix;

          domainOrder.reactivateAndApprove(
            params.adminId,
            finalNumbers,
            finalNotes,
          );

          await tx.raffleTicket.createMany({
            data: finalNumbers.map((number) => ({
              raffleId: current.raffleId,
              orderId: current.id,
              number,
              status: PrismaTicketStatus.PAID,
            })),
          });

          const updated = await tx.order.update({
            where: { id: current.id },
            data: {
              ticketNumbers: finalNumbers,
              quantity: finalNumbers.length,
              status: PrismaOrderStatus.PAID,
              paidAt: domainOrder.paidAt,
              approvedById: domainOrder.approvedById,
              adminNotes: domainOrder.adminNotes,
            },
            include: ORDER_INCLUDE,
          });

          return {
            order: OrderMapper.toDetails(updated),
            wasReactivated: true,
            replacedTickets,
          };
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
          timeout: 15000,
        },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictError(
          'Uma ou mais cotas acabaram de ser reservadas por outro participante. Tente novamente.',
          'TICKET_CONCURRENCY_CONFLICT',
        );
      }
      throw error;
    }
  }

  async markPaymentNotified(order: Order): Promise<OrderWithDetails> {
    const updated = await this.prisma.order.update({
      where: { id: order.id.toString() },
      data: {
        paymentNotifiedAt: order.paymentNotifiedAt,
      },
      include: ORDER_INCLUDE,
    });
    return OrderMapper.toDetails(updated);
  }

  async releaseOrder(order: Order): Promise<OrderWithDetails> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const orderId = order.id.toString();

      await tx.raffleTicket.deleteMany({
        where: { orderId },
      });

      return tx.order.update({
        where: { id: orderId },
        data: {
          status: order.status as unknown as PrismaOrderStatus,
          approvedById: order.approvedById,
          adminNotes: order.adminNotes,
        },
        include: ORDER_INCLUDE,
      });
    });

    return OrderMapper.toDetails(updated);
  }

  async expireOverduePendingOrders(): Promise<number> {
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const overdue = await tx.order.findMany({
        where: {
          status: PrismaOrderStatus.PENDING,
          paymentNotifiedAt: null,
          expiresAt: { lt: now },
        },
        select: { id: true },
      });

      if (overdue.length === 0) return 0;

      const ids = overdue.map((o) => o.id);
      await tx.raffleTicket.deleteMany({
        where: { orderId: { in: ids } },
      });
      await tx.order.updateMany({
        where: { id: { in: ids } },
        data: { status: PrismaOrderStatus.EXPIRED },
      });

      return ids.length;
    });
  }

  async getAdminDashboardMetrics(): Promise<AdminDashboardMetrics> {
    const [
      paidAgg,
      pendingAgg,
      activeRafflesCount,
      totalRafflesCount,
      paidTicketsCount,
      reservedTicketsCount,
      totalUsersCount,
    ] = await Promise.all([
      this.prisma.order.aggregate({
        where: { status: PrismaOrderStatus.PAID },
        _sum: { totalAmountCents: true },
        _count: { _all: true },
      }),
      this.prisma.order.aggregate({
        where: { status: PrismaOrderStatus.PENDING },
        _sum: { totalAmountCents: true },
        _count: { _all: true },
      }),
      this.prisma.raffle.count({
        where: { status: PrismaRaffleStatus.ACTIVE },
      }),
      this.prisma.raffle.count(),
      this.prisma.raffleTicket.count({
        where: { status: PrismaTicketStatus.PAID },
      }),
      this.prisma.raffleTicket.count({
        where: { status: PrismaTicketStatus.RESERVED },
      }),
      this.prisma.user.count(),
    ]);

    return {
      totalRevenueCents: paidAgg._sum.totalAmountCents ?? 0,
      pendingRevenueCents: pendingAgg._sum.totalAmountCents ?? 0,
      paidOrdersCount: paidAgg._count._all,
      pendingOrdersCount: pendingAgg._count._all,
      activeRafflesCount,
      totalRafflesCount,
      totalPaidTickets: paidTicketsCount,
      totalReservedTickets: reservedTicketsCount,
      totalUsersCount,
    };
  }
}
