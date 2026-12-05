import { Email } from '../src/modules/auth/domain/value-objects/email.vo';
import { Phone } from '../src/modules/auth/domain/value-objects/phone.vo';
import { Money } from '../src/modules/raffles/domain/value-objects/money.vo';
import { Slug } from '../src/modules/raffles/domain/value-objects/slug.vo';
import { TicketNumber } from '../src/modules/raffles/domain/value-objects/ticket-number.vo';
import { Raffle } from '../src/modules/raffles/domain/entities/raffle.entity';
import { RafflePackage } from '../src/modules/raffles/domain/entities/raffle-package.entity';
import { RaffleStatus } from '../src/modules/raffles/domain/enums/raffle-status.enum';
import { Order } from '../src/modules/orders/domain/entities/order.entity';
import { OrderStatus } from '../src/modules/orders/domain/enums/order-status.enum';
import { StaticPixBrCodeAdapter } from '../src/modules/orders/infrastructure/adapters/static-pix-brcode.adapter';

describe('Domain Value Objects, Entities & PIX BR Code', () => {
  it('validates and normalizes Email and Phone Value Objects', () => {
    const email = Email.create('  Admin@Rifas.COM  ');
    expect(email.value).toBe('admin@rifas.com');
    expect(() => Email.create('invalido')).toThrow();

    const phone = Phone.create('(11) 98765-4321');
    expect(phone.value).toBe('11987654321');
    expect(phone.formatted).toBe('(11) 98765-4321');
    expect(() => Phone.create('123')).toThrow();
  });

  it('handles Money VO without floating-point precision errors', () => {
    const price = Money.fromReais(19.9);
    expect(price.cents).toBe(1990);
    expect(price.multiply(3).cents).toBe(5970);
    expect(price.multiply(3).toDecimalString()).toBe('59.70');
  });

  it('generates clean URL slugs and validates TicketNumber range', () => {
    const slug = Slug.fromText('iPhone 16 Pro Max — Edição Especial!');
    expect(slug.value).toBe('iphone-16-pro-max-edicao-especial');

    const ticket = TicketNumber.create(7, 1000);
    expect(ticket.format()).toBe('0007');
    expect(() => TicketNumber.create(1001, 1000)).toThrow();
  });

  it('calculates promotional package pricing inside Raffle aggregate', () => {
    const raffle = Raffle.create({
      title: 'Rifa Teste',
      description: 'Descrição de teste da rifa.',
      prizeDescription: 'Prêmio teste',
      ticketPrice: Money.fromReais(10),
      totalTickets: 100,
      packages: [
        RafflePackage.create({
          name: 'Combo 10',
          quantity: 10,
          totalPrice: Money.fromReais(80),
          isPopular: true,
        }),
      ],
    });

    const regular = raffle.calculateOrderPrice(3);
    expect(regular.finalTotal.cents).toBe(3000);
    expect(regular.discountCents).toBe(0);

    const promo = raffle.calculateOrderPrice(10);
    expect(promo.finalTotal.cents).toBe(8000);
    expect(promo.discountCents).toBe(2000);
    expect(promo.appliedPackage?.name).toBe('Combo 10');
  });

  it('resets Raffle draw history and activates immediately or pauses when finished', () => {
    const raffle = Raffle.create({
      title: 'Rifa de Teste',
      description: 'Descrição de teste da rifa.',
      prizeDescription: 'Prêmio teste',
      ticketPrice: Money.fromReais(10),
      totalTickets: 100,
    });

    raffle.finishWithWinner(42, 'winner-user-1');
    expect(raffle.status).toBe(RaffleStatus.FINISHED);
    expect(raffle.winningNumber).toBe(42);
    expect(raffle.winnerUserId).toBe('winner-user-1');

    raffle.resetHistory(false);
    expect(raffle.status).toBe(RaffleStatus.PAUSED);
    expect(raffle.winningNumber).toBeNull();
    expect(raffle.winnerUserId).toBeNull();

    raffle.resetHistory(true);
    expect(raffle.status).toBe(RaffleStatus.ACTIVE);
    expect(raffle.winningNumber).toBeNull();
    expect(raffle.winnerUserId).toBeNull();
  });

  it('enforces Order state transitions on approve/cancel', () => {
    const order = Order.create({
      raffleId: 'raffle-1',
      userId: 'user-1',
      ticketNumbers: [15, 2, 9],
      totalAmount: Money.fromReais(30),
      pixPayload: '000201...',
      pixKeyUsed: '11999999999',
      pixTxId: 'RF1234',
      expiresAt: new Date(Date.now() + 60_000),
    });

    expect(order.ticketNumbers).toEqual([2, 9, 15]);
    expect(order.status).toBe(OrderStatus.PENDING);

    order.approve('admin-1', 'Confirmado no extrato');
    expect(order.status).toBe(OrderStatus.PAID);
    expect(order.paidAt).not.toBeNull();

    expect(() => order.cancel('admin-1')).toThrow();
  });

  it('pauses auto-expiration when buyer notifies PIX payment', () => {
    const pastExpiration = new Date(Date.now() - 60_000);
    const order = Order.create({
      raffleId: 'raffle-1',
      userId: 'user-1',
      ticketNumbers: [4, 8],
      totalAmount: Money.fromReais(20),
      pixPayload: '000201...',
      pixKeyUsed: '11999999999',
      pixTxId: 'RF5678',
      expiresAt: pastExpiration,
    });

    expect(order.isExpired()).toBe(true);

    order.markPaymentNotified();
    expect(order.paymentNotifiedAt).not.toBeNull();
    expect(order.isExpired()).toBe(false);

    order.markExpired();
    expect(order.status).toBe(OrderStatus.PENDING);
  });

  it('allows reactivating and approving an expired or cancelled order with original or replaced tickets', () => {
    const order = Order.create({
      raffleId: 'raffle-1',
      userId: 'user-1',
      ticketNumbers: [10, 20, 30],
      totalAmount: Money.fromReais(30),
      status: OrderStatus.EXPIRED,
      pixPayload: '000201...',
      pixKeyUsed: '11999999999',
      pixTxId: 'RF9999',
      expiresAt: new Date(Date.now() - 120_000),
    });

    // Rejects mismatched ticket count
    expect(() => order.reactivateAndApprove('admin-1', [10, 20])).toThrow();

    // Reactivates with replacement for ticket 20 -> 45
    order.reactivateAndApprove(
      'admin-1',
      [30, 45, 10],
      'Conferido no extrato [Reativado de pedido expirado; cotas substituídas: #020→#045]',
    );

    expect(order.status).toBe(OrderStatus.PAID);
    expect(order.ticketNumbers).toEqual([10, 30, 45]);
    expect(order.paidAt).not.toBeNull();
    expect(order.approvedById).toBe('admin-1');

    // Cannot approve or reactivate again once PAID
    expect(() => order.reactivateAndApprove('admin-1', [10, 30, 45])).toThrow();
    expect(() => order.approve('admin-1')).toThrow();
  });

  it('generates a valid BACEN EMVCo Static PIX BR Code with CRC16-CCITT', async () => {
    const adapter = new StaticPixBrCodeAdapter();
    const result = await adapter.generate({
      pixKey: '11999999999',
      merchantName: 'Rifas Premiadas LTDA',
      merchantCity: 'São Paulo',
      amountCents: 12550,
      txId: 'RFA1B2C3D4',
    });

    expect(result.payload.startsWith('000201')).toBe(true);
    expect(result.payload).toContain('br.gov.bcb.pix');
    expect(result.payload).toContain('5406125.50');
    expect(result.payload).toContain('5802BR');
    expect(result.payload).toContain('6009SAO PAULO');
    expect(result.payload).toContain('RFA1B2C3D4');

    const withoutCrc = result.payload.slice(0, -4);
    const providedCrc = result.payload.slice(-4);
    expect(StaticPixBrCodeAdapter.computeCrc16(withoutCrc)).toBe(providedCrc);
    expect(result.qrCodeDataUrl.startsWith('data:image/png;base64,')).toBe(true);
  });
});
