import { OrderStatus } from '../../domain/enums/order-status.enum';

export interface OrderResponseDto {
  id: string;
  code: string;
  status: OrderStatus;
  quantity: number;
  ticketNumbers: number[];
  ticketNumbersFormatted: string[];
  totalAmountCents: number;
  totalAmountReais: number;
  pixPayload: string;
  pixQrCodeDataUrl: string;
  pixKeyUsed: string;
  pixTxId: string;
  expiresAt: string;
  paymentNotifiedAt: string | null;
  paidAt: string | null;
  adminNotes: string | null;
  createdAt: string;
  wasReactivated?: boolean;
  replacedTickets?: Array<{
    originalFormatted: string;
    replacementFormatted: string;
  }>;
  raffle: {
    id: string;
    title: string;
    slug: string;
    imageUrl: string | null;
  };
  buyer: {
    id: string;
    name: string;
    email: string;
    phone: string;
  };
  paymentMeta?: {
    merchantName: string;
    merchantCity: string;
    whatsappSupport: string | null;
    paymentInstructions: string | null;
  };
}

export interface PublicTicketLookupItemDto {
  orderCode: string;
  status: OrderStatus;
  raffleTitle: string;
  raffleSlug: string;
  buyerNameMasked: string;
  ticketNumbersFormatted: string[];
  totalAmountReais: number;
  createdAt: string;
}
