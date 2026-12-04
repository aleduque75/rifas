'use client';

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, MessageCircle, Search, XCircle } from 'lucide-react';
import { Order, OrderStatus } from '@/types';
import { apiRequest } from '@/lib/api';
import { formatBRL, formatDateBR, ORDER_STATUS_META } from '@/lib/format';
import { ModalDialog } from '@/components/ui/ModalDialog';

function buildBuyerWhatsAppUrl(
  order: Order,
  kind: 'APPROVED' | 'PENDING',
): string | null {
  const digits = order.buyer.phone.replace(/\D/g, '');
  if (digits.length < 10) return null;
  const phone =
    digits.startsWith('55') && digits.length >= 12
      ? digits
      : digits.length === 10 || digits.length === 11
        ? `55${digits}`
        : digits;

  const firstName = order.buyer.name.trim().split(/\s+/)[0] || 'Participante';
  const ticketsText = order.ticketNumbersFormatted
    .slice(0, 40)
    .map((n) => `#${n}`)
    .join(', ');
  const ticketsSuffix =
    order.ticketNumbersFormatted.length > 40
      ? ` ... (+${order.ticketNumbersFormatted.length - 40} cotas)`
      : '';

  const message =
    kind === 'APPROVED'
      ? `Olá, ${firstName}! ✅ Seu pagamento PIX da rifa "${order.raffle.title}" (Pedido ${order.code}) foi CONFIRMADO!\n\n🎟️ Seus números da sorte: ${ticketsText}${ticketsSuffix}\n\nObrigado por participar e boa sorte! 🍀`
      : `Olá, ${firstName}! Passando para confirmar sua reserva na rifa "${order.raffle.title}" (Pedido ${order.code} — ${formatBRL(order.totalAmountReais)}).\n\n🔢 Cotas reservadas: ${ticketsText}${ticketsSuffix}\n\nAssim que fizer o PIX, nos avise por aqui para liberarmos a confirmação!`;

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'ALL'>('PENDING');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [actionType, setActionType] = useState<'APPROVE' | 'REJECT' | null>(null);
  const [notes, setNotes] = useState('');
  const [processing, setProcessing] = useState(false);
  const [feedback, setFeedback] = useState<{
    text: string;
    whatsappUrl?: string | null;
  } | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== 'ALL') qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());

      const data = await apiRequest<Order[]>(
        `/admin/orders${qs.toString() ? `?${qs.toString()}` : ''}`,
        { auth: true },
      );
      setOrders(data);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const openActionModal = (order: Order, type: 'APPROVE' | 'REJECT') => {
    setSelectedOrder(order);
    setActionType(type);
    setNotes('');
  };

  const closeModal = () => {
    setSelectedOrder(null);
    setActionType(null);
    setNotes('');
  };

  const confirmAction = async () => {
    if (!selectedOrder || !actionType) return;
    setProcessing(true);
    setFeedback(null);
    try {
      const endpoint =
        actionType === 'APPROVE'
          ? `/admin/orders/${selectedOrder.id}/approve`
          : `/admin/orders/${selectedOrder.id}/reject`;

      await apiRequest(endpoint, {
        method: 'POST',
        auth: true,
        body: { notes: notes.trim() || undefined },
      });

      setFeedback(
        actionType === 'APPROVE'
          ? {
              text: `Pedido ${selectedOrder.code} aprovado com sucesso!`,
              whatsappUrl: buildBuyerWhatsAppUrl(selectedOrder, 'APPROVED'),
            }
          : {
              text: `Pedido ${selectedOrder.code} cancelado e cotas liberadas.`,
            },
      );
      closeModal();
      await loadOrders();
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Erro ao processar pedido.',
      });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">
          Pedidos & Aprovação PIX
        </h1>
        <p className="text-sm text-slate-600">
          Valide os pagamentos PIX recebidos na sua conta e confirme as cotas
          dos participantes.
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
        >
          <span>{feedback.text}</span>
          {feedback.whatsappUrl && (
            <a
              href={feedback.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-green-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-green-700"
            >
              <MessageCircle className="h-4 w-4" />
              Enviar confirmação no WhatsApp
            </a>
          )}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'PENDING', label: 'Pendentes' },
              { id: 'PAID', label: 'Pagos' },
              { id: 'CANCELLED', label: 'Cancelados' },
              { id: 'EXPIRED', label: 'Expirados' },
              { id: 'ALL', label: 'Todos' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                statusFilter === tab.id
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
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar código, nome ou telefone..."
            aria-label="Filtrar pedidos"
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm sm:w-64"
          />
        </div>
      </div>

      {/* Orders List */}
      {loading ? (
        <div className="h-56 animate-pulse rounded-2xl bg-white" />
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
          Nenhum pedido encontrado com esse filtro.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const statusMeta = ORDER_STATUS_META[order.status];
            return (
              <div
                key={order.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-black text-slate-900">
                        {order.code}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                      <span className="text-xs text-slate-400">
                        {formatDateBR(order.createdAt)}
                      </span>
                    </div>

                    <p className="text-sm font-bold text-slate-800">
                      {order.raffle.title}
                    </p>
                    <p className="text-xs text-slate-600">
                      Comprador: <strong>{order.buyer.name}</strong> •{' '}
                      {order.buyer.email} • WhatsApp: {order.buyer.phone}
                    </p>
                    <p className="text-xs text-slate-500">
                      TxID PIX: <code>{order.pixTxId}</code>
                      {order.adminNotes && (
                        <span> • Obs: {order.adminNotes}</span>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-col items-start gap-2 sm:items-end">
                    <p className="text-xl font-black text-emerald-700">
                      {formatBRL(order.totalAmountReais)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {order.quantity} cota(s)
                    </p>

                    {order.status === 'PENDING' && (
                      <div className="mt-1 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => openActionModal(order, 'APPROVE')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Aprovar PIX
                        </button>
                        <button
                          type="button"
                          onClick={() => openActionModal(order, 'REJECT')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
                        >
                          <XCircle className="h-4 w-4" />
                          Recusar
                        </button>
                        {buildBuyerWhatsAppUrl(order, 'PENDING') && (
                          <a
                            href={buildBuyerWhatsAppUrl(order, 'PENDING')!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-green-200 bg-green-50 px-3 py-2 text-xs font-bold text-green-700 transition hover:bg-green-100"
                          >
                            <MessageCircle className="h-4 w-4" />
                            WhatsApp
                          </a>
                        )}
                      </div>
                    )}

                    {order.status === 'PAID' &&
                      buildBuyerWhatsAppUrl(order, 'APPROVED') && (
                        <a
                          href={buildBuyerWhatsAppUrl(order, 'APPROVED')!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-green-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-green-700"
                        >
                          <MessageCircle className="h-4 w-4" />
                          Enviar confirmação no WhatsApp
                        </a>
                      )}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                  {order.ticketNumbersFormatted.map((num) => (
                    <span
                      key={num}
                      className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-700"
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

      {/* Confirmation Native Dialog Modal */}
      <ModalDialog
        open={Boolean(selectedOrder && actionType)}
        onClose={closeModal}
        title={
          actionType === 'APPROVE'
            ? `Aprovar PIX — ${selectedOrder?.code}`
            : `Cancelar Pedido — ${selectedOrder?.code}`
        }
      >
        {selectedOrder && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              {actionType === 'APPROVE' ? (
                <>
                  Confirma o recebimento de{' '}
                  <strong>{formatBRL(selectedOrder.totalAmountReais)}</strong>{' '}
                  via PIX de <strong>{selectedOrder.buyer.name}</strong>? As{' '}
                  {selectedOrder.quantity} cotas serão marcadas como{' '}
                  <strong>PAGAS</strong>.
                </>
              ) : (
                <>
                  Tem certeza que deseja cancelar o pedido de{' '}
                  <strong>{selectedOrder.buyer.name}</strong>? As{' '}
                  {selectedOrder.quantity} cotas serão liberadas imediatamente
                  na grade.
                </>
              )}
            </p>

            <div>
              <label
                htmlFor="admin-order-notes"
                className="block text-xs font-bold text-slate-700"
              >
                Observação interna (opcional)
              </label>
              <input
                id="admin-order-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  actionType === 'APPROVE'
                    ? 'Ex: Conferido no extrato Nubank'
                    : 'Ex: Comprovante não enviado no prazo'
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Voltar
              </button>
              <button
                type="button"
                disabled={processing}
                onClick={confirmAction}
                className={`rounded-xl px-5 py-2 text-sm font-bold text-white disabled:opacity-50 ${
                  actionType === 'APPROVE'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {processing
                  ? 'Processando...'
                  : actionType === 'APPROVE'
                    ? 'Confirmar Aprovação'
                    : 'Confirmar Cancelamento'}
              </button>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
