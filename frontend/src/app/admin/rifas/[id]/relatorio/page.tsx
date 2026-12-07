'use client';

import { FormEvent, use, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  DollarSign,
  Download,
  MessageCircle,
  Pencil,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Ticket,
  Trophy,
  Users,
} from 'lucide-react';
import {
  RaffleReport,
  RaffleReportBuyer,
  RaffleReportOrder,
  RaffleReportTicket,
  ResetRaffleResponse,
} from '@/types';
import { apiRequest } from '@/lib/api';
import {
  formatBRL,
  formatDateBR,
  formatPhoneBR,
  ORDER_STATUS_META,
  RAFFLE_STATUS_META,
} from '@/lib/format';
import { ModalDialog } from '@/components/ui/ModalDialog';
import {
  EditableBuyer,
  EditBuyerModal,
} from '@/components/admin/EditBuyerModal';

type ReportTab = 'BUYERS' | 'TICKETS' | 'ORDERS';
type StatusFilter = 'ALL' | 'PAID' | 'PENDING';

function normalizeWhatsAppPhoneBR(rawPhone: string): string | null {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 10) return null;
  if (digits.startsWith('55') && digits.length >= 12) return digits;
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits;
}

function buildQuickWhatsAppUrl(
  phoneRaw: string,
  buyerName: string,
  raffleTitle: string,
  tickets: string[],
  isPaid: boolean,
): string | null {
  const phone = normalizeWhatsAppPhoneBR(phoneRaw);
  if (!phone) return null;
  const firstName = buyerName.trim().split(/\s+/)[0] || 'Participante';
  const nums = tickets.slice(0, 40).map((n) => `#${n}`).join(', ');
  const suffix =
    tickets.length > 40 ? ` ... (+${tickets.length - 40} cotas)` : '';
  const text = isPaid
    ? `Olá, ${firstName}! ✅ Confirmando suas cotas pagas na rifa "${raffleTitle}": ${nums}${suffix}. Boa sorte! 🍀`
    : `Olá, ${firstName}! Passando sobre suas cotas reservadas na rifa "${raffleTitle}" (${nums}${suffix}). Qualquer dúvida estou à disposição!`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

function csvEscape(value: string | number): string {
  const str = String(value ?? '');
  if (/[;"\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const bom = '\uFEFF';
  const lines = [
    headers.map(csvEscape).join(';'),
    ...rows.map((row) => row.map(csvEscape).join(';')),
  ];
  const blob = new Blob([bom + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function AdminRaffleReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  const [report, setReport] = useState<RaffleReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [tab, setTab] = useState<ReportTab>('BUYERS');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [search, setSearch] = useState('');

  // Reset modal (hidden inside danger zone at bottom)
  const [resetOpen, setResetOpen] = useState(false);
  const [resetActivate, setResetActivate] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [editingBuyer, setEditingBuyer] = useState<EditableBuyer | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<RaffleReport>(
        `/admin/raffles/${id}/report`,
        { auth: true },
      );
      setReport(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao carregar relatório da rifa.',
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const normalizedQuery = search.trim().toLowerCase();
  const numericQuery = search.replace(/\D/g, '');

  const filteredBuyers = useMemo<RaffleReportBuyer[]>(() => {
    if (!report) return [];
    return report.buyers.filter((buyer) => {
      if (statusFilter === 'PAID' && buyer.paidTicketsCount === 0) return false;
      if (statusFilter === 'PENDING' && buyer.reservedTicketsCount === 0)
        return false;
      if (!normalizedQuery) return true;

      const matchesName = buyer.name.toLowerCase().includes(normalizedQuery);
      const matchesEmail = buyer.email.toLowerCase().includes(normalizedQuery);
      const matchesPhone =
        numericQuery.length > 0 &&
        buyer.phone.replace(/\D/g, '').includes(numericQuery);
      const matchesTicket =
        buyer.paidTicketsFormatted.some(
          (n) =>
            n.includes(normalizedQuery) ||
            (numericQuery && String(Number(n)) === String(Number(numericQuery))),
        ) ||
        buyer.reservedTicketsFormatted.some(
          (n) =>
            n.includes(normalizedQuery) ||
            (numericQuery && String(Number(n)) === String(Number(numericQuery))),
        );

      return matchesName || matchesEmail || matchesPhone || matchesTicket;
    });
  }, [report, statusFilter, normalizedQuery, numericQuery]);

  const filteredTickets = useMemo<RaffleReportTicket[]>(() => {
    if (!report) return [];
    return report.tickets.filter((t) => {
      if (statusFilter === 'PAID' && t.status !== 'PAID') return false;
      if (statusFilter === 'PENDING' && t.status !== 'RESERVED') return false;
      if (!normalizedQuery) return true;

      return (
        t.numberFormatted.includes(normalizedQuery) ||
        String(t.number) === normalizedQuery.replace(/^#/, '') ||
        t.buyer.name.toLowerCase().includes(normalizedQuery) ||
        t.orderCode.toLowerCase().includes(normalizedQuery) ||
        (numericQuery.length > 0 &&
          t.buyer.phone.replace(/\D/g, '').includes(numericQuery))
      );
    });
  }, [report, statusFilter, normalizedQuery, numericQuery]);

  const filteredOrders = useMemo<RaffleReportOrder[]>(() => {
    if (!report) return [];
    return report.orders.filter((o) => {
      if (statusFilter === 'PAID' && o.status !== 'PAID') return false;
      if (statusFilter === 'PENDING' && o.status !== 'PENDING') return false;
      if (!normalizedQuery) return true;

      return (
        o.code.toLowerCase().includes(normalizedQuery) ||
        o.buyer.name.toLowerCase().includes(normalizedQuery) ||
        (numericQuery.length > 0 &&
          o.buyer.phone.replace(/\D/g, '').includes(numericQuery)) ||
        o.ticketNumbersFormatted.some((n) => n.includes(normalizedQuery))
      );
    });
  }, [report, statusFilter, normalizedQuery, numericQuery]);

  const handleExportCsv = () => {
    if (!report) return;
    const slug = report.raffle.slug || 'rifa';

    if (tab === 'BUYERS') {
      downloadCsv(
        `relatorio-compradores-${slug}.csv`,
        [
          'Comprador',
          'WhatsApp',
          'E-mail',
          'Cotas Pagas (Qtd)',
          'Números Pagos',
          'Total Pago (R$)',
          'Cotas Reservadas (Qtd)',
          'Números Reservados',
          'Pendente (R$)',
          'Último Pedido',
        ],
        filteredBuyers.map((b) => [
          b.name,
          b.phone,
          b.email,
          b.paidTicketsCount,
          b.paidTicketsFormatted.map((n) => `#${n}`).join(', '),
          b.totalPaidReais.toFixed(2).replace('.', ','),
          b.reservedTicketsCount,
          b.reservedTicketsFormatted.map((n) => `#${n}`).join(', '),
          b.totalPendingReais.toFixed(2).replace('.', ','),
          formatDateBR(b.lastOrderAt),
        ]),
      );
      return;
    }

    if (tab === 'TICKETS') {
      downloadCsv(
        `relatorio-cotas-${slug}.csv`,
        ['Cota', 'Status', 'Comprador', 'WhatsApp', 'Pedido', 'Data'],
        filteredTickets.map((t) => [
          `#${t.numberFormatted}`,
          t.status === 'PAID' ? 'Pago' : 'Reservado',
          t.buyer.name,
          t.buyer.phone,
          t.orderCode,
          formatDateBR(t.paidAt || t.createdAt),
        ]),
      );
      return;
    }

    downloadCsv(
      `relatorio-pedidos-${slug}.csv`,
      [
        'Pedido',
        'Status',
        'Comprador',
        'WhatsApp',
        'Qtd Cotas',
        'Números',
        'Valor (R$)',
        'Criado em',
        'Pago em',
        'Observações',
      ],
      filteredOrders.map((o) => [
        o.code,
        ORDER_STATUS_META[o.status].label,
        o.buyer.name,
        o.buyer.phone,
        o.quantity,
        o.ticketNumbersFormatted.map((n) => `#${n}`).join(', '),
        o.totalAmountReais.toFixed(2).replace('.', ','),
        formatDateBR(o.createdAt),
        o.paidAt ? formatDateBR(o.paidAt) : '-',
        o.adminNotes || '',
      ]),
    );
  };

  const handleResetRaffle = async (e: FormEvent) => {
    e.preventDefault();
    if (!report) return;
    setResetting(true);
    setFeedback(null);
    try {
      const result = await apiRequest<ResetRaffleResponse>(
        `/admin/raffles/${report.raffle.id}/reset`,
        {
          method: 'POST',
          auth: true,
          body: { activateImmediately: resetActivate },
        },
      );
      const nextStatusLabel = RAFFLE_STATUS_META[result.raffle.status].label;
      setFeedback(
        `Rifa zerada! ${result.deletedOrdersCount} pedido(s) e ${result.deletedTicketsCount} cota(s) removidos. Status atual: ${nextStatusLabel}.`,
      );
      setResetOpen(false);
      await loadReport();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao zerar histórico da rifa.',
      );
    } finally {
      setResetting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-48 animate-pulse rounded-xl bg-white" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="space-y-4 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        <p className="font-bold">{error || 'Relatório não encontrado.'}</p>
        <Link
          href="/admin/rifas"
          className="inline-flex items-center gap-1.5 font-semibold text-rose-900 underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para Gerenciar Rifas
        </Link>
      </div>
    );
  }

  const { raffle, summary } = report;
  const statusMeta = RAFFLE_STATUS_META[raffle.status];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href="/admin/rifas"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-emerald-700 print:hidden"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar para Rifas
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-black text-slate-900">
              Relatório de Compradores
            </h1>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusMeta.badgeClass}`}
            >
              {statusMeta.label}
            </span>
          </div>
          <p className="mt-1 text-sm font-medium text-slate-600">
            {raffle.title} • {formatBRL(raffle.ticketPriceReais)}/cota •{' '}
            {summary.totalTickets} cotas
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={loadReport}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Atualizar
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar Excel (CSV)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" />
            Imprimir
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
        >
          {feedback}
        </div>
      )}

      {raffle.winner && (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <Trophy className="h-5 w-5 shrink-0 text-amber-600" />
          <span>
            <strong>Ganhador Oficial:</strong> {raffle.winner.name} — Cota #
            {raffle.winningNumberFormatted}
          </span>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              PIX Confirmado
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <DollarSign className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-black text-emerald-700">
            {formatBRL(summary.confirmedRevenueReais)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {summary.paidOrdersCount} pedido(s) pago(s)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Aguardando PIX
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-black text-amber-700">
            {formatBRL(summary.pendingRevenueReais)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {summary.pendingOrdersCount} pedido(s) pendente(s)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Cotas Vendidas
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
              <Ticket className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900">
            {summary.paidTicketsCount} / {summary.totalTickets}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {summary.progressPercent}% • {summary.reservedTicketsCount}{' '}
            reservada(s) • {summary.availableTicketsCount} livre(s)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Compradores
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900">
            {summary.uniquePaidBuyersCount}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            com pagamento confirmado ({summary.uniqueTotalBuyersCount} no total)
          </p>
        </div>
      </div>

      {/* Tabs + Filters */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm print:hidden">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                {
                  id: 'BUYERS',
                  label: `Por Comprador (${report.buyers.length})`,
                },
                {
                  id: 'TICKETS',
                  label: `Por Número (${report.tickets.length})`,
                },
                {
                  id: 'ORDERS',
                  label: `Por Pedido (${report.orders.length})`,
                },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  tab === item.id
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
              {(
                [
                  { id: 'ALL', label: 'Todos' },
                  { id: 'PAID', label: 'Pagos' },
                  { id: 'PENDING', label: 'Pendentes' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    statusFilter === st.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <div className="relative flex-1 sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar nome, Zap, nº..."
                aria-label="Filtrar relatório"
                className="w-full rounded-xl border border-slate-200 py-1.5 pl-9 pr-3 text-sm sm:w-56"
              />
            </div>
          </div>
        </div>
      </div>

      {/* TAB 1: BY BUYER */}
      {tab === 'BUYERS' && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          {filteredBuyers.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">
              Nenhum comprador encontrado para os filtros selecionados.
            </p>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="report-buyers-caption"
              className="report-table-wrapper"
            >
              <table className="report-table text-left text-sm">
                <caption id="report-buyers-caption" className="sr-only">
                  Listagem consolidada de compradores da rifa {raffle.title}
                </caption>
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3 font-bold">
                      Comprador
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3 font-bold">
                      WhatsApp
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3 font-bold">
                      Cotas
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3 font-bold">
                      Números
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3 font-bold">
                      Total Pago
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3 font-bold print:hidden">
                      Ação
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBuyers.map((buyer) => {
                    const hasPaid = buyer.paidTicketsCount > 0;
                    const waUrl = buildQuickWhatsAppUrl(
                      buyer.phone,
                      buyer.name,
                      raffle.title,
                      hasPaid
                        ? buyer.paidTicketsFormatted
                        : buyer.reservedTicketsFormatted,
                      hasPaid,
                    );
                    return (
                      <tr key={buyer.userId} className="hover:bg-slate-50/70">
                        <th
                          scope="row"
                          className="px-4 py-3 font-bold text-slate-900"
                        >
                          <div>{buyer.name}</div>
                          <div className="text-[11px] font-normal text-slate-400">
                            Último pedido: {formatDateBR(buyer.lastOrderAt)}
                          </div>
                        </th>
                        <td
                          data-label="WhatsApp"
                          className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700"
                        >
                          {formatPhoneBR(buyer.phone)}
                        </td>
                        <td
                          data-label="Cotas"
                          className="whitespace-nowrap px-4 py-3 text-xs"
                        >
                          <div className="flex flex-wrap gap-1.5">
                            {buyer.paidTicketsCount > 0 && (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                                {buyer.paidTicketsCount} paga(s)
                              </span>
                            )}
                            {buyer.reservedTicketsCount > 0 && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-800">
                                {buyer.reservedTicketsCount} reservada(s)
                              </span>
                            )}
                          </div>
                        </td>
                        <td data-label="Números" className="px-4 py-3">
                          <div className="flex max-w-md flex-wrap gap-1">
                            {buyer.paidTicketsFormatted.map((num) => (
                              <span
                                key={`p-${num}`}
                                className="rounded-md bg-emerald-600 px-2 py-0.5 font-mono text-xs font-bold text-white"
                              >
                                #{num}
                              </span>
                            ))}
                            {buyer.reservedTicketsFormatted.map((num) => (
                              <span
                                key={`r-${num}`}
                                className="rounded-md border border-amber-200 bg-amber-100 px-2 py-0.5 font-mono text-xs font-bold text-amber-800"
                              >
                                #{num}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td
                          data-label="Total Pago"
                          className="whitespace-nowrap px-4 py-3"
                        >
                          <div className="font-black text-emerald-700">
                            {formatBRL(buyer.totalPaidReais)}
                          </div>
                          {buyer.totalPendingReais > 0 && (
                            <div className="text-[11px] font-semibold text-amber-700">
                              + {formatBRL(buyer.totalPendingReais)} pendente
                            </div>
                          )}
                        </td>
                        <td
                          data-label="Ação"
                          className="whitespace-nowrap px-4 py-3 print:hidden"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingBuyer({
                                  id: buyer.userId,
                                  name: buyer.name,
                                  phone: buyer.phone,
                                  email: buyer.email,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              Editar
                            </button>
                            {waUrl && (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg bg-green-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-green-700"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                WhatsApp
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: BY TICKET NUMBER */}
      {tab === 'TICKETS' && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          {filteredTickets.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">
              Nenhuma cota ocupada encontrada para os filtros selecionados.
            </p>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="report-tickets-caption"
              className="report-table-wrapper"
            >
              <table className="report-table text-left text-sm">
                <caption id="report-tickets-caption" className="sr-only">
                  Listagem por número de cota da rifa {raffle.title}
                </caption>
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3 font-bold">
                      Cota
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3 font-bold">
                      Status
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3 font-bold">
                      Comprador
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3 font-bold">
                      WhatsApp
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3 font-bold">
                      Pedido
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3 font-bold">
                      Data
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTickets.map((t) => (
                    <tr key={t.number} className="hover:bg-slate-50/70">
                      <th
                        scope="row"
                        className="whitespace-nowrap px-4 py-2.5 font-mono text-sm font-black text-slate-900"
                      >
                        #{t.numberFormatted}
                      </th>
                      <td data-label="Status" className="whitespace-nowrap px-4 py-2.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            t.status === 'PAID'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {t.status === 'PAID' ? 'Pago' : 'Reservado'}
                        </span>
                      </td>
                      <td
                        data-label="Comprador"
                        className="px-4 py-2.5 font-semibold text-slate-800"
                      >
                        {t.buyer.name}
                      </td>
                      <td
                        data-label="WhatsApp"
                        className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-slate-600"
                      >
                        {formatPhoneBR(t.buyer.phone)}
                      </td>
                      <td
                        data-label="Pedido"
                        className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-slate-600"
                      >
                        {t.orderCode}
                      </td>
                      <td
                        data-label="Data"
                        className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-500"
                      >
                        {formatDateBR(t.paidAt || t.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: BY ORDER */}
      {tab === 'ORDERS' && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          {filteredOrders.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">
              Nenhum pedido encontrado para os filtros selecionados.
            </p>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="report-orders-caption"
              className="report-table-wrapper"
            >
              <table className="report-table text-left text-sm">
                <caption id="report-orders-caption" className="sr-only">
                  Histórico completo de pedidos da rifa {raffle.title}
                </caption>
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3 font-bold">
                      Pedido
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3 font-bold">
                      Status
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3 font-bold">
                      Comprador
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3 font-bold">
                      Cotas
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3 font-bold">
                      Valor
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3 font-bold">
                      Data
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOrders.map((o) => {
                    const orderMeta = ORDER_STATUS_META[o.status];
                    return (
                      <tr key={o.id} className="hover:bg-slate-50/70">
                        <th
                          scope="row"
                          className="whitespace-nowrap px-4 py-3 font-mono text-xs font-black text-slate-900"
                        >
                          <div>{o.code}</div>
                          {o.adminNotes && (
                            <div className="max-w-[180px] truncate font-sans text-[11px] font-normal text-slate-400">
                              {o.adminNotes}
                            </div>
                          )}
                        </th>
                        <td data-label="Status" className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${orderMeta.badgeClass}`}
                          >
                            {orderMeta.label}
                          </span>
                        </td>
                        <td data-label="Comprador" className="px-4 py-3">
                          <div className="font-semibold text-slate-800">
                            {o.buyer.name}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs text-slate-500">
                              {formatPhoneBR(o.buyer.phone)}
                            </span>
                            <button
                              type="button"
                              onClick={() => setEditingBuyer(o.buyer)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-bold text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 print:hidden"
                            >
                              <Pencil className="h-2.5 w-2.5" aria-hidden="true" />
                              Editar
                            </button>
                          </div>
                        </td>
                        <td data-label="Cotas" className="px-4 py-3">
                          <div className="flex max-w-xs flex-wrap gap-1">
                            {o.ticketNumbersFormatted.map((num) => (
                              <span
                                key={num}
                                className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-bold text-slate-700"
                              >
                                #{num}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td
                          data-label="Valor"
                          className="whitespace-nowrap px-4 py-3 font-bold text-emerald-700"
                        >
                          {formatBRL(o.totalAmountReais)}
                        </td>
                        <td
                          data-label="Data"
                          className="whitespace-nowrap px-4 py-3 text-xs text-slate-500"
                        >
                          <div>{formatDateBR(o.createdAt)}</div>
                          {o.paidAt && (
                            <div className="text-[11px] text-emerald-700">
                              Pago: {formatDateBR(o.paidAt)}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Hidden Danger Zone (also lets finished raffles be reset without cluttering main cards) */}
      <details className="rounded-2xl border border-slate-200 bg-white p-4 text-xs shadow-sm print:hidden">
        <summary className="cursor-pointer select-none font-bold text-slate-400 hover:text-rose-700">
          Opções avançadas da rifa (Zona de perigo)
        </summary>
        <div className="mt-3 flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-slate-600">
            Precisa apagar todo o histórico de testes (pedidos, cotas e sorteio)
            desta rifa para recomeçar do zero?
          </p>
          <button
            type="button"
            onClick={() => {
              setResetActivate(true);
              setResetOpen(true);
            }}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Zerar e Limpar Histórico
          </button>
        </div>
      </details>

      {/* Reset History Confirmation Modal */}
      <ModalDialog
        open={resetOpen}
        onClose={() => {
          if (!resetting) setResetOpen(false);
        }}
        title={`Zerar e Limpar Histórico — ${raffle.title}`}
      >
        <form onSubmit={handleResetRaffle} className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div className="space-y-1.5">
              <p className="font-bold">
                Esta ação é permanente e limpa todo o histórico desta rifa:
              </p>
              <ul className="list-disc space-y-1 pl-4 text-xs text-rose-800">
                <li>
                  Apaga <strong>todos os pedidos</strong> desta rifa (pendentes,
                  pagos, cancelados e expirados).
                </li>
                <li>
                  Libera <strong>todas as {summary.totalTickets} cotas</strong>{' '}
                  ({summary.paidTicketsCount} paga(s) e{' '}
                  {summary.reservedTicketsCount} reservada(s)).
                </li>
                <li>Remove qualquer ganhador ou sorteio anterior.</li>
              </ul>
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={resetActivate}
              onChange={(e) => setResetActivate(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span>
              <strong className="block text-slate-900">
                Ativar rifa imediatamente após zerar
              </strong>
              <span className="text-xs text-slate-500">
                Deixa a rifa com status <strong>Ativa</strong> pronta para rodar.
              </span>
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              autoFocus
              disabled={resetting}
              onClick={() => setResetOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={resetting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-5 py-2 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" />
              {resetting
                ? 'Zerando...'
                : resetActivate
                  ? 'Zerar e Colocar para Rodar'
                  : 'Zerar e Limpar Histórico'}
            </button>
          </div>
        </form>
      </ModalDialog>

      <EditBuyerModal
        buyer={editingBuyer}
        onClose={() => setEditingBuyer(null)}
        onSaved={async (updated) => {
          setFeedback(
            `Dados do comprador ${updated.name} atualizados com sucesso! WhatsApp: ${updated.phoneFormatted}.`,
          );
          await loadReport();
        }}
      />
    </div>
  );
}
