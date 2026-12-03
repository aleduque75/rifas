'use client';

import { useMemo, useState } from 'react';
import {
  Check,
  Grid3X3,
  Minus,
  Plus,
  Search,
  Shuffle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Raffle, RaffleTicketsBoard } from '@/types';
import { formatBRL } from '@/lib/format';

interface HybridTicketSelectorProps {
  raffle: Raffle;
  board: RaffleTicketsBoard;
  submitting: boolean;
  onSubmitOrder: (payload: {
    selectionMode: 'MANUAL' | 'RANDOM';
    selectedNumbers?: number[];
    quantity?: number;
  }) => void;
}

type GridFilter = 'ALL' | 'AVAILABLE' | 'RESERVED' | 'PAID' | 'SELECTED';

const PAGE_SIZE = 100;

export function HybridTicketSelector({
  raffle,
  board,
  submitting,
  onSubmitOrder,
}: HybridTicketSelectorProps) {
  const [mode, setMode] = useState<'RANDOM' | 'MANUAL'>('RANDOM');
  const [randomQty, setRandomQty] = useState<number>(
    Math.max(raffle.minTicketsPerOrder, raffle.packages[0]?.quantity ?? 1),
  );
  const [selectedNumbers, setSelectedNumbers] = useState<number[]>([]);
  const [filter, setFilter] = useState<GridFilter>('ALL');
  const [searchNum, setSearchNum] = useState('');
  const [page, setPage] = useState(1);

  const paidSet = useMemo(() => new Set(board.paidNumbers), [board.paidNumbers]);
  const reservedSet = useMemo(
    () => new Set(board.reservedNumbers),
    [board.reservedNumbers],
  );
  const selectedSet = useMemo(() => new Set(selectedNumbers), [selectedNumbers]);

  const formatNum = (n: number) => String(n).padStart(board.padLength, '0');

  const activeQuantity =
    mode === 'RANDOM' ? randomQty : selectedNumbers.length;

  const pricing = useMemo(() => {
    const regularCents = raffle.ticketPriceCents * activeQuantity;
    const matchedPkg = raffle.packages.find((p) => p.quantity === activeQuantity);
    if (matchedPkg && matchedPkg.totalPriceCents < regularCents) {
      return {
        regularReais: regularCents / 100,
        finalReais: matchedPkg.totalPriceReais,
        discountReais: (regularCents - matchedPkg.totalPriceCents) / 100,
        packageName: matchedPkg.name,
      };
    }
    return {
      regularReais: regularCents / 100,
      finalReais: regularCents / 100,
      discountReais: 0,
      packageName: null as string | null,
    };
  }, [activeQuantity, raffle]);

  const filteredNumbers = useMemo(() => {
    const list: number[] = [];
    const query = searchNum.trim();

    for (let n = 1; n <= board.totalTickets; n++) {
      if (query) {
        const formatted = formatNum(n);
        if (!formatted.includes(query) && !String(n).includes(query)) continue;
      }
      if (filter === 'AVAILABLE' && (paidSet.has(n) || reservedSet.has(n))) {
        continue;
      }
      if (filter === 'RESERVED' && !reservedSet.has(n)) continue;
      if (filter === 'PAID' && !paidSet.has(n)) continue;
      if (filter === 'SELECTED' && !selectedSet.has(n)) continue;
      list.push(n);
    }
    return list;
  }, [board.totalTickets, board.padLength, filter, searchNum, paidSet, reservedSet, selectedSet]);

  const totalPages = Math.max(1, Math.ceil(filteredNumbers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleNumbers = filteredNumbers.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  const toggleManualNumber = (num: number) => {
    if (paidSet.has(num) || reservedSet.has(num)) return;
    setSelectedNumbers((prev) => {
      if (prev.includes(num)) {
        return prev.filter((item) => item !== num);
      }
      if (prev.length >= raffle.maxTicketsPerOrder) {
        return prev;
      }
      return [...prev, num].sort((a, b) => a - b);
    });
  };

  const clampQty = (next: number) => {
    const maxAllowed = Math.min(
      raffle.maxTicketsPerOrder,
      Math.max(1, raffle.stats.availableCount),
    );
    return Math.max(raffle.minTicketsPerOrder, Math.min(maxAllowed, next));
  };

  const handleCheckout = () => {
    if (mode === 'RANDOM') {
      onSubmitOrder({ selectionMode: 'RANDOM', quantity: randomQty });
    } else {
      onSubmitOrder({ selectionMode: 'MANUAL', selectedNumbers });
    }
  };

  const canCheckout =
    !submitting &&
    raffle.status === 'ACTIVE' &&
    raffle.stats.availableCount > 0 &&
    activeQuantity >= raffle.minTicketsPerOrder &&
    activeQuantity <= raffle.maxTicketsPerOrder;

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-100 p-1.5">
        <button
          type="button"
          onClick={() => setMode('RANDOM')}
          className={`flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold transition ${
            mode === 'RANDOM'
              ? 'bg-white text-emerald-700 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Shuffle className="h-4 w-4" />
          Aleatório & Combos
        </button>
        <button
          type="button"
          onClick={() => setMode('MANUAL')}
          className={`flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold transition ${
            mode === 'MANUAL'
              ? 'bg-white text-emerald-700 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Grid3X3 className="h-4 w-4" />
          Escolher na Grade
          {selectedNumbers.length > 0 && (
            <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-xs text-white">
              {selectedNumbers.length}
            </span>
          )}
        </button>
      </div>

      {/* Promo Packages (highlighted in both modes, directly clickable in RANDOM) */}
      {raffle.packages.length > 0 && (
        <div>
          <div className="mb-2.5 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-500" />
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-700">
              Pacotes Promocionais
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {raffle.packages.map((pkg) => {
              const isSelected =
                mode === 'RANDOM' && randomQty === pkg.quantity;
              return (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => {
                    setMode('RANDOM');
                    setRandomQty(clampQty(pkg.quantity));
                  }}
                  className={`relative flex flex-col items-start rounded-2xl border p-4 text-left transition ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 bg-white hover:border-emerald-300'
                  }`}
                >
                  {pkg.isPopular && (
                    <span className="absolute -top-2.5 right-3 rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-white shadow-sm">
                      Mais Vendido
                    </span>
                  )}
                  <span className="text-xs font-semibold text-slate-500">
                    {pkg.name}
                  </span>
                  <span className="mt-1 text-2xl font-black text-slate-900">
                    {pkg.quantity} cotas
                  </span>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-base font-extrabold text-emerald-700">
                      {formatBRL(pkg.totalPriceReais)}
                    </span>
                    {pkg.savingsPercent > 0 && (
                      <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[11px] font-bold text-emerald-800">
                        -{pkg.savingsPercent}%
                      </span>
                    )}
                  </div>
                  <span className="mt-0.5 text-xs text-slate-500">
                    {formatBRL(pkg.pricePerTicketReais)} por cota
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* RANDOM Mode Panel */}
      {mode === 'RANDOM' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-600">
            O sistema escolhe automaticamente{' '}
            <strong>{randomQty} número(s) disponível(is)</strong> para você no
            momento da reserva.
          </p>

          <div className="mt-4 grid grid-cols-4 gap-2">
            {[1, 5, 10, 25].map((inc) => (
              <button
                key={inc}
                type="button"
                onClick={() => setRandomQty((prev) => clampQty(prev + inc))}
                className="rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-sm font-bold text-slate-800 transition hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-700"
              >
                +{inc}
              </button>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between gap-3">
            <button
              type="button"
              aria-label="Diminuir quantidade"
              onClick={() => setRandomQty((prev) => clampQty(prev - 1))}
              className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100"
            >
              <Minus className="h-5 w-5" />
            </button>
            <input
              type="number"
              aria-label="Quantidade de cotas"
              inputMode="numeric"
              min={raffle.minTicketsPerOrder}
              max={Math.min(raffle.maxTicketsPerOrder, raffle.stats.availableCount)}
              value={randomQty}
              onChange={(e) => setRandomQty(clampQty(Number(e.target.value) || 1))}
              className="h-12 flex-1 rounded-xl border border-slate-300 text-center text-xl font-black text-slate-900"
            />
            <button
              type="button"
              aria-label="Aumentar quantidade"
              onClick={() => setRandomQty((prev) => clampQty(prev + 1))}
              className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      {/* MANUAL Grid Mode Panel */}
      {mode === 'MANUAL' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          {/* Legend + Filters */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'ALL', label: `Todos (${board.totalTickets})` },
                  {
                    id: 'AVAILABLE',
                    label: `Livres (${raffle.stats.availableCount})`,
                  },
                  {
                    id: 'RESERVED',
                    label: `Reservados (${raffle.stats.reservedCount})`,
                  },
                  { id: 'PAID', label: `Pagos (${raffle.stats.soldCount})` },
                  {
                    id: 'SELECTED',
                    label: `Selecionados (${selectedNumbers.length})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setFilter(tab.id);
                    setPage(1);
                  }}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    filter === tab.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                inputMode="numeric"
                value={searchNum}
                onChange={(e) => {
                  setSearchNum(e.target.value);
                  setPage(1);
                }}
                placeholder="Buscar nº..."
                aria-label="Buscar número específico"
                className="w-full rounded-xl border border-slate-200 py-1.5 pl-9 pr-3 text-sm sm:w-40"
              />
            </div>
          </div>

          {/* Selected Numbers Chips */}
          {selectedNumbers.length > 0 && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-900">
                  Cotas selecionadas ({selectedNumbers.length}/{raffle.maxTicketsPerOrder})
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedNumbers([])}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Limpar
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selectedNumbers.map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => toggleManualNumber(num)}
                    title="Clique para remover"
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    {formatNum(num)} ×
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Numbers Grid */}
          <div className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-8 md:grid-cols-10">
            {visibleNumbers.map((num) => {
              const isPaid = paidSet.has(num);
              const isReserved = reservedSet.has(num);
              const isSelected = selectedSet.has(num);

              let btnClass =
                'border-slate-200 bg-white text-slate-800 hover:border-emerald-400 hover:bg-emerald-50';
              if (isPaid) {
                btnClass =
                  'cursor-not-allowed border-slate-200 bg-slate-200 text-slate-400 line-through';
              } else if (isReserved) {
                btnClass =
                  'cursor-not-allowed border-amber-200 bg-amber-100 text-amber-700';
              } else if (isSelected) {
                btnClass =
                  'border-emerald-600 bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-500/30';
              }

              return (
                <button
                  key={num}
                  type="button"
                  disabled={isPaid || isReserved}
                  onClick={() => toggleManualNumber(num)}
                  className={`flex h-10 items-center justify-center rounded-xl border text-xs font-bold transition ${btnClass}`}
                >
                  {isSelected && <Check className="mr-0.5 h-3 w-3" />}
                  {formatNum(num)}
                </button>
              );
            })}
          </div>

          {visibleNumbers.length === 0 && (
            <p className="py-8 text-center text-sm text-slate-500">
              Nenhum número encontrado para esse filtro.
            </p>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-sm">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 disabled:opacity-40"
              >
                ← Anterior
              </button>
              <span className="text-xs font-medium text-slate-500">
                Página {safePage} de {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 disabled:opacity-40"
              >
                Próxima →
              </button>
            </div>
          )}
        </div>
      )}

      {/* Checkout Bar */}
      <div className="sticky bottom-4 z-20 rounded-2xl border border-slate-200 bg-slate-900 p-5 text-white shadow-xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <span>
                {activeQuantity} cota(s) selecionada(s) ({mode === 'RANDOM' ? 'Aleatórias' : 'Manuais'})
              </span>
              {pricing.packageName && (
                <span className="rounded-full bg-amber-500/20 px-2 py-0.5 font-semibold text-amber-300">
                  {pricing.packageName}
                </span>
              )}
            </div>
            <div className="mt-1 flex items-baseline gap-2.5">
              <span className="text-2xl font-black text-emerald-400">
                {formatBRL(pricing.finalReais)}
              </span>
              {pricing.discountReais > 0 && (
                <>
                  <span className="text-sm text-slate-400 line-through">
                    {formatBRL(pricing.regularReais)}
                  </span>
                  <span className="text-xs font-bold text-emerald-300">
                    Economize {formatBRL(pricing.discountReais)}
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={!canCheckout}
            onClick={handleCheckout}
            className="rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting
              ? 'Reservando cotas...'
              : activeQuantity === 0
                ? 'Selecione seus números'
                : 'Reservar e Gerar PIX →'}
          </button>
        </div>
      </div>
    </div>
  );
}
