'use client';

import { FormEvent, use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Gift,
  RefreshCw,
  Trophy,
} from 'lucide-react';
import { Order, Raffle, RaffleTicketsBoard, User } from '@/types';
import { apiRequest } from '@/lib/api';
import { formatBRL, formatDateBR, RAFFLE_STATUS_META } from '@/lib/format';
import { useAuth } from '@/contexts/AuthContext';
import { HybridTicketSelector } from '@/components/raffle/HybridTicketSelector';
import { ModalDialog } from '@/components/ui/ModalDialog';

interface PendingSelection {
  selectionMode: 'MANUAL' | 'RANDOM';
  selectedNumbers?: number[];
  quantity?: number;
}

export default function RaffleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const router = useRouter();
  const { user, setSession } = useAuth();

  const [raffle, setRaffle] = useState<Raffle | null>(null);
  const [board, setBoard] = useState<RaffleTicketsBoard | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Quick Checkout Modal (sem senha)
  const [pendingSelection, setPendingSelection] =
    useState<PendingSelection | null>(null);
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [quickError, setQuickError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      const [r, b] = await Promise.all([
        apiRequest<Raffle>(`/raffles/${slug}`),
        apiRequest<RaffleTicketsBoard>(`/raffles/${slug}/tickets`),
      ]);
      setRaffle(r);
      setBoard(b);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar rifa.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateOrder = async (payload: PendingSelection) => {
    if (!raffle) return;
    if (!user) {
      setQuickError(null);
      setPendingSelection(payload);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const order = await apiRequest<Order>('/orders', {
        method: 'POST',
        auth: true,
        body: {
          raffleId: raffle.id,
          ...payload,
        },
      });
      router.push(`/pedido/${order.id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao reservar cotas.',
      );
      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!raffle || !pendingSelection) return;

    setSubmitting(true);
    setQuickError(null);
    try {
      const res = await apiRequest<{
        accessToken: string;
        user: User;
        order: Order;
      }>('/orders/quick', {
        method: 'POST',
        body: {
          raffleId: raffle.id,
          ...pendingSelection,
          buyerName: buyerName.trim(),
          buyerPhone: buyerPhone.trim(),
          buyerEmail: buyerEmail.trim() || undefined,
        },
      });

      setSession(res.accessToken, res.user);
      setPendingSelection(null);
      router.push(`/pedido/${res.order.id}`);
    } catch (err) {
      setQuickError(
        err instanceof Error ? err.message : 'Erro ao reservar cotas.',
      );
      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <div className="h-96 animate-pulse rounded-3xl bg-white shadow-sm" />
      </div>
    );
  }

  if (!raffle || !board) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">
          Rifa não encontrada
        </h1>
        <p className="mt-2 text-sm text-slate-600">{error}</p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para rifas
        </Link>
      </div>
    );
  }

  const statusMeta = RAFFLE_STATUS_META[raffle.status];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link
        href="/"
        className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-emerald-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar às campanhas
      </Link>

      {/* Raffle Header Card */}
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-12">
          <div className="relative flex min-h-[280px] items-center justify-center overflow-hidden bg-slate-950 md:col-span-6">
            {raffle.imageUrl ? (
              <>
                <img
                  src={raffle.imageUrl}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-2xl"
                />
                <img
                  src={raffle.imageUrl}
                  alt={raffle.title}
                  className="relative z-10 max-h-[540px] w-full object-contain"
                />
              </>
            ) : (
              <div className="flex h-full min-h-[260px] w-full items-center justify-center bg-gradient-to-br from-emerald-600 to-teal-800 text-white">
                <Trophy className="h-16 w-16 opacity-80" />
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between p-6 md:col-span-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-bold ${statusMeta.badgeClass}`}
                >
                  {statusMeta.label}
                </span>
                <button
                  type="button"
                  onClick={loadData}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Atualizar grade
                </button>
              </div>

              <h1 className="mt-3 text-2xl font-black text-slate-900 sm:text-3xl">
                {raffle.title}
              </h1>

              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                {raffle.description}
              </p>

              <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-3.5 text-sm text-emerald-950">
                <Gift className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <div>
                  <span className="font-bold">Prêmio: </span>
                  {raffle.prizeDescription}
                </div>
              </div>
            </div>

            <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-medium text-slate-500">
                    Valor unitário da cota
                  </span>
                  <p className="text-2xl font-black text-emerald-700">
                    {formatBRL(raffle.ticketPriceReais)}
                  </p>
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                    <Calendar className="h-3.5 w-3.5" />
                    Previsão do sorteio
                  </span>
                  <p className="text-sm font-bold text-slate-800">
                    {formatDateBR(raffle.drawDate)}
                  </p>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-600">
                  <span>
                    {raffle.stats.soldCount} pagas • {raffle.stats.reservedCount}{' '}
                    reservadas • {raffle.stats.availableCount} livres
                  </span>
                  <span className="text-emerald-700">
                    {raffle.stats.progressPercent}%
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500"
                    style={{
                      width: `${Math.max(3, raffle.stats.progressPercent)}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Winner Banner if Finished */}
      {raffle.status === 'FINISHED' && raffle.winner && (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-3xl border border-amber-300 bg-gradient-to-r from-amber-50 to-yellow-50 p-6 text-center shadow-sm sm:flex-row sm:text-left">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white shadow">
            <Trophy className="h-8 w-8" />
          </div>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-amber-700">
              Sorteio Encerrado — Ganhador Oficial
            </p>
            <h2 className="mt-0.5 text-xl font-black text-slate-900">
              {raffle.winner.name} — Cota Premiada #{raffle.winningNumberFormatted}
            </h2>
          </div>
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <div
          role="alert"
          aria-live="polite"
          className="mt-6 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Hybrid Ticket Selector */}
      {raffle.status === 'ACTIVE' && (
        <div className="mt-8">
          <HybridTicketSelector
            raffle={raffle}
            board={board}
            submitting={submitting}
            onSubmitOrder={handleCreateOrder}
          />
        </div>
      )}

      {/* Quick Checkout Modal (Nome + WhatsApp, sem senha) */}
      <ModalDialog
        open={Boolean(pendingSelection)}
        onClose={() => {
          if (!submitting) setPendingSelection(null);
        }}
        title="Seus dados para gerar o PIX"
      >
        <form onSubmit={handleQuickCheckoutSubmit} className="space-y-4">
          <p className="text-sm text-slate-600">
            Não precisa criar senha! Informe seu nome e WhatsApp para garantir
            suas cotas e consultar seus bilhetes depois.
          </p>

          {quickError && (
            <div
              role="alert"
              aria-live="polite"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
            >
              {quickError}
            </div>
          )}

          <div>
            <label
              htmlFor="quick-name"
              className="block text-sm font-semibold text-slate-700"
            >
              Nome completo *
            </label>
            <input
              id="quick-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              minLength={2}
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              placeholder="Ex: João Santos"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="quick-phone"
              className="block text-sm font-semibold text-slate-700"
            >
              WhatsApp (com DDD) *
            </label>
            <input
              id="quick-phone"
              name="tel"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              required
              minLength={10}
              value={buyerPhone}
              onChange={(e) => setBuyerPhone(e.target.value)}
              placeholder="(11) 99999-9999"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="quick-email"
              className="block text-sm font-semibold text-slate-700"
            >
              E-mail (opcional)
            </label>
            <input
              id="quick-email"
              name="email"
              type="email"
              autoComplete="email"
              value={buyerEmail}
              onChange={(e) => setBuyerEmail(e.target.value)}
              placeholder="seu@email.com"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
          >
            {submitting ? 'Gerando PIX...' : 'Reservar e Gerar QR Code PIX →'}
          </button>

          <p className="text-center text-xs text-slate-500">
            É administrador ou já tem senha?{' '}
            <Link
              href={`/login?redirect=${encodeURIComponent(`/rifas/${slug}`)}`}
              className="font-bold text-emerald-700 hover:underline"
            >
              Entrar com senha
            </Link>
          </p>
        </form>
      </ModalDialog>
    </div>
  );
}
