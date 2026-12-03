'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Clock,
  DollarSign,
  RefreshCw,
  Ticket,
  TrendingUp,
  Users,
} from 'lucide-react';
import { AdminDashboardMetrics } from '@/types';
import { apiRequest } from '@/lib/api';
import { formatCentsBRL } from '@/lib/format';

export default function AdminDashboardPage() {
  const [metrics, setMetrics] = useState<AdminDashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [expiring, setExpiring] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<AdminDashboardMetrics>('/admin/dashboard', {
        auth: true,
      });
      setMetrics(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  const handleExpireOverdue = async () => {
    setExpiring(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ expiredCount: number }>(
        '/admin/orders/expire-overdue',
        { method: 'POST', auth: true },
      );
      setFeedback(
        res.expiredCount > 0
          ? `${res.expiredCount} reserva(s) vencida(s) expirada(s) e cotas liberadas!`
          : 'Nenhuma reserva vencida encontrada no momento.',
      );
      await loadMetrics();
    } finally {
      setExpiring(false);
    }
  };

  const cards = metrics
    ? [
        {
          label: 'Receita Confirmada (PIX)',
          value: formatCentsBRL(metrics.totalRevenueCents),
          sub: `${metrics.paidOrdersCount} pedido(s) pago(s)`,
          icon: DollarSign,
          accent: 'bg-emerald-100 text-emerald-700',
        },
        {
          label: 'Aguardando Aprovação PIX',
          value: formatCentsBRL(metrics.pendingRevenueCents),
          sub: `${metrics.pendingOrdersCount} pedido(s) pendente(s)`,
          icon: Clock,
          accent: 'bg-amber-100 text-amber-700',
        },
        {
          label: 'Cotas Pagas',
          value: String(metrics.totalPaidTickets),
          sub: `${metrics.totalReservedTickets} reservada(s) no momento`,
          icon: Ticket,
          accent: 'bg-indigo-100 text-indigo-700',
        },
        {
          label: 'Rifas Ativas',
          value: `${metrics.activeRafflesCount} / ${metrics.totalRafflesCount}`,
          sub: 'Campanhas publicadas',
          icon: TrendingUp,
          accent: 'bg-teal-100 text-teal-700',
        },
        {
          label: 'Participantes Cadastrados',
          value: String(metrics.totalUsersCount),
          sub: 'Contas na plataforma',
          icon: Users,
          accent: 'bg-slate-100 text-slate-700',
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Visão Geral</h1>
          <p className="text-sm text-slate-600">
            Acompanhe vendas, aprovações PIX pendentes e desempenho das rifas.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExpireOverdue}
          disabled={expiring}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${expiring ? 'animate-spin' : ''}`} />
          Liberar Reservas Vencidas
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {feedback}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    {card.label}
                  </span>
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                </div>
                <p className="mt-3 text-2xl font-black text-slate-900">
                  {card.value}
                </p>
                <p className="mt-1 text-xs text-slate-500">{card.sub}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link
          href="/admin/pedidos"
          className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 transition hover:border-amber-400"
        >
          <h2 className="text-base font-bold text-amber-950">
            Fila de Aprovação PIX ({metrics?.pendingOrdersCount ?? 0})
          </h2>
          <p className="mt-1 text-sm text-amber-800">
            Confira os comprovantes recebidos e aprove ou recuse pedidos
            pendentes.
          </p>
        </Link>

        <Link
          href="/admin/rifas"
          className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 transition hover:border-emerald-400"
        >
          <h2 className="text-base font-bold text-emerald-950">
            Gerenciar Rifas & Sorteios
          </h2>
          <p className="mt-1 text-sm text-emerald-800">
            Crie novas campanhas, configure combos promocionais e realize
            sorteios.
          </p>
        </Link>
      </div>
    </div>
  );
}
