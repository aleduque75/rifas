export type UserRole = 'USER' | 'ADMIN';

export type RaffleStatus =
  | 'DRAFT'
  | 'ACTIVE'
  | 'PAUSED'
  | 'FINISHED'
  | 'CANCELLED';

export type OrderStatus = 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  phoneFormatted: string;
  role: UserRole;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface RafflePackage {
  id: string;
  name: string;
  quantity: number;
  totalPriceCents: number;
  totalPriceReais: number;
  pricePerTicketReais: number;
  savingsPercent: number;
  isPopular: boolean;
}

export interface RaffleStats {
  soldCount: number;
  reservedCount: number;
  availableCount: number;
  progressPercent: number;
}

export interface Raffle {
  id: string;
  title: string;
  slug: string;
  description: string;
  prizeDescription: string;
  imageUrl: string | null;
  ticketPriceCents: number;
  ticketPriceReais: number;
  totalTickets: number;
  minTicketsPerOrder: number;
  maxTicketsPerOrder: number;
  status: RaffleStatus;
  drawDate: string | null;
  winningNumber: number | null;
  winningNumberFormatted: string | null;
  winner: {
    id: string;
    name: string;
  } | null;
  packages: RafflePackage[];
  stats: RaffleStats;
  createdAt: string;
  updatedAt: string;
}

export interface RaffleTicketsBoard {
  raffleId: string;
  totalTickets: number;
  padLength: number;
  reservedNumbers: number[];
  paidNumbers: number[];
}

export interface ResetRaffleResponse {
  raffle: Raffle;
  deletedOrdersCount: number;
  deletedTicketsCount: number;
}

export interface RaffleReportBuyer {
  userId: string;
  name: string;
  phone: string;
  email: string;
  paidTicketsCount: number;
  reservedTicketsCount: number;
  paidTicketsFormatted: string[];
  reservedTicketsFormatted: string[];
  paidOrdersCount: number;
  pendingOrdersCount: number;
  totalPaidCents: number;
  totalPaidReais: number;
  totalPendingCents: number;
  totalPendingReais: number;
  lastOrderAt: string;
}

export interface RaffleReportTicket {
  number: number;
  numberFormatted: string;
  status: 'RESERVED' | 'PAID';
  orderId: string;
  orderCode: string;
  paidAt: string | null;
  createdAt: string;
  buyer: {
    id: string;
    name: string;
    phone: string;
    email: string;
  };
}

export interface RaffleReportOrder {
  id: string;
  code: string;
  status: OrderStatus;
  quantity: number;
  ticketNumbersFormatted: string[];
  totalAmountCents: number;
  totalAmountReais: number;
  paidAt: string | null;
  createdAt: string;
  adminNotes: string | null;
  buyer: {
    id: string;
    name: string;
    phone: string;
    email: string;
  };
}

export interface RaffleReportSummary {
  totalTickets: number;
  paidTicketsCount: number;
  reservedTicketsCount: number;
  availableTicketsCount: number;
  progressPercent: number;
  confirmedRevenueCents: number;
  confirmedRevenueReais: number;
  pendingRevenueCents: number;
  pendingRevenueReais: number;
  uniquePaidBuyersCount: number;
  uniqueTotalBuyersCount: number;
  paidOrdersCount: number;
  pendingOrdersCount: number;
  cancelledOrdersCount: number;
  expiredOrdersCount: number;
}

export interface RaffleReport {
  raffle: Raffle;
  summary: RaffleReportSummary;
  buyers: RaffleReportBuyer[];
  tickets: RaffleReportTicket[];
  orders: RaffleReportOrder[];
}

export interface Order {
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

export interface PublicTicketLookupItem {
  orderCode: string;
  status: OrderStatus;
  raffleTitle: string;
  raffleSlug: string;
  buyerNameMasked: string;
  ticketNumbersFormatted: string[];
  totalAmountReais: number;
  createdAt: string;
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

export interface PixSettings {
  pixKey: string;
  merchantName: string;
  merchantCity: string;
  expirationMinutes: number;
  whatsappSupport: string | null;
  paymentInstructions: string | null;
  telegramBotToken: string | null;
  telegramAdminChatId: string | null;
  telegramTokenFromEnv?: boolean;
  telegramChatIdFromEnv?: boolean;
  updatedAt: string;
}

export interface TelegramTestResult {
  ok: boolean;
  botUsername?: string;
  sentTo: string[];
  message: string;
}
