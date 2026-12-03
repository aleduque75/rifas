import { OrderStatus, RaffleStatus } from '@/types';

export function formatBRL(reais: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(reais);
}

export function formatCentsBRL(cents: number): string {
  return formatBRL(cents / 100);
}

export function formatDateBR(iso: string | null): string {
  if (!iso) return 'A definir';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string }
> = {
  PENDING: {
    label: 'Aguardando PIX',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  PAID: {
    label: 'Pago / Confirmado',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  CANCELLED: {
    label: 'Cancelado',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
  },
  EXPIRED: {
    label: 'Expirado',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

export const RAFFLE_STATUS_META: Record<
  RaffleStatus,
  { label: string; badgeClass: string }
> = {
  DRAFT: {
    label: 'Rascunho',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  ACTIVE: {
    label: 'Ativa',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  PAUSED: {
    label: 'Pausada',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  FINISHED: {
    label: 'Encerrada',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  },
  CANCELLED: {
    label: 'Cancelada',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
  },
};
