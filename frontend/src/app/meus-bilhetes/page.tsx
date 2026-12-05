'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { QrCode, Search, Ticket } from 'lucide-react';
import { Order, PublicTicketLookupItem } from '@/types';
import { apiRequest } from '@/lib/api';
import { formatBRL, formatDateBR, ORDER_STATUS_META } from '@/lib/format';
import { useAuth } from '@/contexts/AuthContext';

export default function MyTicketsPage() {
  const { user, loading: authLoading } = useAuth();

  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const [query, setQuery] = useState('');
  const [lookupResults, setLookupResults] = useState<
    PublicTicketLookupItem[] | null
  >(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && user) {
      setLoadingOrders(true);
      apiRequest<Order[]>('/orders/my', { auth: true })
        .then(setMyOrders)
        .finally(() => setLoadingOrders(false));
    }
  }, [authLoading, user]);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    if (query.trim().length < 4) {
      setSearchError('Digite pelo menos 4 caracteres para consultar.');
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const results = await apiRequest<PublicTicketLookupItem[]>(
        `/orders/lookup?query=${encodeURIComponent(query.trim())}`,
      );
      setLookupResults(results);
    } catch (err) {
      setSearchError(
        err instanceof Error ? err.message : 'Erro ao consultar bilhetes.',
      );
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-10 sm:px-6">
      {/* Public Quick Lookup */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-black text-slate-900">
            Consulta Rápida de Bilhetes
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Consulte suas cotas informando seu e-mail, WhatsApp/telefone ou o
            código do pedido (ex: <code>RF-1A2B3C4D</code>).
          </p>
        </div>

        <form
          onSubmit={handleLookup}
          className="mt-5 flex flex-col gap-3 sm:flex-row"
        >
          <div className="flex-1">
            <label htmlFor="lookup-query" className="sr-only">
              E-mail, telefone ou código do pedido
            </label>
            <input
              id="lookup-query"
              name="query"
              type="text"
              required
              minLength={4}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ex: maria@email.com, 11999999999 ou RF-A1B2C3D4"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            <Search className="h-4 w-4" />
            {searching ? 'Consultando...' : 'Consultar'}
          </button>
        </form>

        {searchError && (
          <p role="alert" className="mt-3 text-sm font-medium text-rose-600">
            {searchError}
          </p>
        )}

        {lookupResults !== null && (
          <div className="mt-6 space-y-3">
            {lookupResults.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                Nenhum bilhete encontrado para essa consulta.
              </p>
            ) : (
              lookupResults.map((item) => {
                const statusMeta = ORDER_STATUS_META[item.status];
                return (
                  <div
                    key={item.orderCode}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-bold text-slate-500">
                          {item.orderCode} • {item.buyerNameMasked}
                        </span>
                        <h3 className="text-base font-bold text-slate-900">
                          {item.raffleTitle}
                        </h3>
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {item.ticketNumbersFormatted.map((num) => (
                        <span
                          key={num}
                          className="rounded-md bg-white px-2.5 py-1 font-mono text-xs font-bold text-slate-800 ring-1 ring-slate-200"
                        >
                          #{num}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </section>

      {/* Logged-in User's Orders */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-black text-slate-900">Meus Pedidos</h2>
          {!user && !authLoading && (
            <Link
              href="/login?redirect=/meus-bilhetes"
              className="text-sm font-bold text-emerald-700 hover:underline"
            >
              Entrar para ver histórico completo →
            </Link>
          )}
        </div>

        {user && loadingOrders && (
          <div className="h-40 animate-pulse rounded-2xl bg-white" />
        )}

        {user && !loadingOrders && myOrders.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <Ticket className="mx-auto h-10 w-10 text-slate-400" />
            <p className="mt-3 text-sm font-semibold text-slate-700">
              Você ainda não reservou nenhuma cota.
            </p>
            <Link
              href="/"
              className="mt-4 inline-block rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white"
            >
              Explorar Rifas Ativas
            </Link>
          </div>
        )}

        {user && myOrders.length > 0 && (
          <div className="space-y-4">
            {myOrders.map((order) => {
              const statusMeta = ORDER_STATUS_META[order.status];
              return (
                <div
                  key={order.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-500">
                          {order.code}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                        {order.status === 'PENDING' && order.paymentNotifiedAt && (
                          <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-bold text-sky-700">
                            PIX informado • em conferência
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 text-lg font-bold text-slate-900">
                        {order.raffle.title}
                      </h3>
                      <p className="text-xs text-slate-500">
                        Criado em {formatDateBR(order.createdAt)} •{' '}
                        <strong>{formatBRL(order.totalAmountReais)}</strong>
                      </p>
                    </div>

                    <Link
                      href={`/pedido/${order.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <QrCode className="h-4 w-4" />
                      {order.status === 'PENDING'
                        ? 'Pagar com PIX'
                        : 'Ver Detalhes'}
                    </Link>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {order.ticketNumbersFormatted.map((num) => (
                      <span
                        key={num}
                        className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold ${
                          order.status === 'PAID'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        #{num}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
