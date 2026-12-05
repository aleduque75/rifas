'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MessageCircle,
  Paperclip,
  RefreshCw,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Order } from '@/types';
import { apiPostFormData, apiRequest } from '@/lib/api';
import { formatBRL, formatDateBR, ORDER_STATUS_META } from '@/lib/format';
import { useAuth } from '@/contexts/AuthContext';

export default function OrderPaymentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, loading: authLoading } = useAuth();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [remainingText, setRemainingText] = useState<string>('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [notifyingPayment, setNotifyingPayment] = useState(false);
  const [paymentNotifiedMsg, setPaymentNotifiedMsg] = useState<string | null>(
    null,
  );
  const [notifyError, setNotifyError] = useState<string | null>(null);

  const fetchOrder = useCallback(async () => {
    try {
      const data = await apiRequest<Order>(`/orders/${id}`, { auth: true });
      setOrder(data);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao carregar pedido.',
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!authLoading && user) {
      fetchOrder();
    } else if (!authLoading && !user) {
      setLoading(false);
    }
  }, [authLoading, user, fetchOrder]);

  // Poll every 15s while order is PENDING or awaiting expired-order reactivation
  useEffect(() => {
    if (
      !order ||
      (order.status !== 'PENDING' &&
        !(order.status === 'EXPIRED' && order.paymentNotifiedAt))
    ) {
      return;
    }
    const interval = setInterval(fetchOrder, 15000);
    return () => clearInterval(interval);
  }, [order, fetchOrder]);

  // Live countdown timer (paused once buyer notifies payment)
  useEffect(() => {
    if (!order || order.status !== 'PENDING' || order.paymentNotifiedAt) return;
    const updateTimer = () => {
      const diffMs = new Date(order.expiresAt).getTime() - Date.now();
      if (diffMs <= 0) {
        setRemainingText('Tempo de reserva esgotado');
        return;
      }
      const mins = Math.floor(diffMs / 60000);
      const secs = Math.floor((diffMs % 60000) / 1000);
      setRemainingText(
        `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
      );
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [order]);

  const handleCopy = async (text: string, type: 'payload' | 'key') => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'payload') {
        setCopiedPayload(true);
        setTimeout(() => setCopiedPayload(false), 3000);
      } else {
        setCopiedKey(true);
        setTimeout(() => setCopiedKey(false), 3000);
      }
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleNotifyPayment = async () => {
    if (!order) return;
    setNotifyingPayment(true);
    setNotifyError(null);
    try {
      const formData = new FormData();
      if (receiptFile) {
        formData.append('file', receiptFile);
      }
      const res = await apiPostFormData<{ notified: boolean; message: string }>(
        `/orders/${order.id}/notify-payment`,
        formData,
      );
      setPaymentNotifiedMsg(res.message);
      setReceiptFile(null);
      await fetchOrder();
    } catch (err) {
      setNotifyError(
        err instanceof Error
          ? err.message
          : 'Erro ao enviar aviso de pagamento.',
      );
    } finally {
      setNotifyingPayment(false);
    }
  };

  if (loading || authLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="h-96 animate-pulse rounded-3xl bg-white" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">Faça login para ver seu pedido</h1>
        <Link
          href={`/login?redirect=${encodeURIComponent(`/pedido/${id}`)}`}
          className="mt-5 inline-block rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white"
        >
          Entrar na Conta
        </Link>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <p className="text-rose-600">{error || 'Pedido não encontrado.'}</p>
        <Link
          href="/meus-bilhetes"
          className="mt-4 inline-block text-sm font-semibold text-emerald-700 underline"
        >
          Ir para Meus Bilhetes
        </Link>
      </div>
    );
  }

  const statusMeta = ORDER_STATUS_META[order.status];
  const whatsappClean = order.paymentMeta?.whatsappSupport?.replace(/\D/g, '');
  const whatsappMessage = encodeURIComponent(
    `Olá! Acabei de fazer o PIX do pedido ${order.code} (${formatBRL(
      order.totalAmountReais,
    )}) na rifa "${order.raffle.title}". Segue meu comprovante:`,
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        {/* Top Status Header */}
        <div
          className={`px-6 py-5 ${
            order.status === 'PAID'
              ? 'bg-emerald-600 text-white'
              : order.status === 'PENDING'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-200 text-slate-800'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
                Pedido {order.code}
              </p>
              <h1 className="mt-1 text-xl font-black sm:text-2xl">
                {order.status === 'PAID'
                  ? 'Pagamento Confirmado! Boa sorte!'
                  : order.status === 'PENDING'
                    ? 'Finalize seu pagamento via PIX'
                    : `Pedido ${statusMeta.label}`}
              </h1>
            </div>
            <span
              className={`rounded-full border px-3 py-1 text-xs font-bold ${statusMeta.badgeClass}`}
            >
              {statusMeta.label}
            </span>
          </div>
        </div>

        <div className="space-y-6 p-6">
          {/* Paid state banner */}
          {order.status === 'PAID' && (
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
              <div>
                <p className="font-bold">Suas cotas estão garantidas!</p>
                <p className="mt-0.5 text-sm">
                  Pagamento aprovado em {formatDateBR(order.paidAt)}. Você já
                  está concorrendo na rifa{' '}
                  <strong>{order.raffle.title}</strong>.
                </p>
              </div>
            </div>
          )}

          {/* Cancelled / Expired banner */}
          {(order.status === 'CANCELLED' || order.status === 'EXPIRED') && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-900">
                <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-rose-600" />
                <div>
                  <p className="font-bold">Reserva encerrada</p>
                  <p className="mt-0.5 text-sm">
                    As cotas deste pedido foram liberadas novamente na grade.
                    {order.status === 'EXPIRED'
                      ? ' Caso você ainda não tenha pago, basta fazer uma nova reserva na página da rifa.'
                      : ' Você pode fazer uma nova reserva na página da rifa.'}
                  </p>
                </div>
              </div>

              {order.status === 'EXPIRED' && (
                <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-amber-950">
                      Já fez o PIX antes de expirar?
                    </p>
                    <button
                      type="button"
                      onClick={fetchOrder}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-100"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Verificar status
                    </button>
                  </div>
                  <p className="text-xs leading-relaxed text-amber-900">
                    Não se preocupe! Se você já realizou a transferência PIX de{' '}
                    <strong>{formatBRL(order.totalAmountReais)}</strong>, avise
                    o administrador abaixo para que ele confira seu pagamento e
                    reative suas cotas.
                  </p>

                  {paymentNotifiedMsg || order.paymentNotifiedAt ? (
                    <div
                      role="status"
                      aria-live="polite"
                      className="flex items-start gap-2 rounded-xl border border-emerald-300 bg-white p-3 text-xs font-medium text-emerald-900"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>
                        {paymentNotifiedMsg ||
                          `Aviso de pagamento registrado em ${formatDateBR(
                            order.paymentNotifiedAt,
                          )}. O administrador está conferindo seu PIX para reativar suas cotas.`}
                      </span>
                    </div>
                  ) : (
                    <>
                      {notifyError && (
                        <p
                          role="alert"
                          className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
                        >
                          {notifyError}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-50">
                          <Paperclip className="h-3.5 w-3.5" />
                          {receiptFile
                            ? receiptFile.name
                            : 'Anexar comprovante (opcional)'}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,application/pdf"
                            onChange={(e) =>
                              setReceiptFile(e.target.files?.[0] ?? null)
                            }
                            className="sr-only"
                          />
                        </label>
                        {receiptFile && (
                          <button
                            type="button"
                            onClick={() => setReceiptFile(null)}
                            className="text-xs font-semibold text-rose-600 hover:underline"
                          >
                            Remover
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={notifyingPayment}
                        onClick={handleNotifyPayment}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-amber-700 disabled:opacity-50"
                      >
                        <Send className="h-4 w-4" />
                        {notifyingPayment
                          ? 'Enviando aviso...'
                          : 'Já paguei o PIX! Pedir reativação'}
                      </button>
                    </>
                  )}

                  {whatsappClean && (
                    <a
                      href={`https://wa.me/${whatsappClean}?text=${whatsappMessage}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-green-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-green-700"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Enviar Comprovante no WhatsApp
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Pending PIX QR Code & Copia e Cola */}
          {order.status === 'PENDING' && (
            <>
              {order.paymentNotifiedAt ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950">
                  <div className="flex items-center gap-2 font-semibold">
                    <ShieldCheck className="h-5 w-5 shrink-0 text-sky-600" />
                    <span>
                      PIX informado em {formatDateBR(order.paymentNotifiedAt)} —
                      reserva protegida contra expiração automática aguardando
                      conferência.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={fetchOrder}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-100"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Verificar aprovação
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
                  <div className="flex items-center gap-2 font-semibold">
                    <Clock className="h-4 w-4 text-amber-600" />
                    <span>Reserva válida por:</span>
                    <span className="font-mono text-base font-black text-amber-800">
                      {remainingText}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={fetchOrder}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-100"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Verificar aprovação
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
                <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 p-5 md:col-span-5">
                  <img
                    src={order.pixQrCodeDataUrl}
                    alt="QR Code PIX para pagamento"
                    className="h-56 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-sm"
                  />
                  <p className="mt-3 text-center text-xs text-slate-500">
                    Abra o app do seu banco e escaneie o QR Code PIX acima
                  </p>
                </div>

                <div className="flex flex-col justify-between space-y-4 md:col-span-7">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Valor exato do PIX
                    </span>
                    <p className="text-3xl font-black text-emerald-700">
                      {formatBRL(order.totalAmountReais)}
                    </p>
                    {order.paymentMeta && (
                      <p className="mt-1 text-xs text-slate-500">
                        Recebedor:{' '}
                        <strong>{order.paymentMeta.merchantName}</strong> (
                        {order.paymentMeta.merchantCity})
                      </p>
                    )}
                  </div>

                  {/* PIX Copia e Cola */}
                  <div>
                    <label
                      htmlFor="pix-payload"
                      className="block text-xs font-bold uppercase tracking-wide text-slate-600"
                    >
                      PIX Copia e Cola (Recomendado)
                    </label>
                    <div className="mt-1.5 flex gap-2">
                      <input
                        id="pix-payload"
                        type="text"
                        readOnly
                        value={order.pixPayload}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono text-xs text-slate-700"
                      />
                      <button
                        type="button"
                        onClick={() => handleCopy(order.pixPayload, 'payload')}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700"
                      >
                        {copiedPayload ? (
                          <>
                            <Check className="h-4 w-4" />
                            Copiado!
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4" />
                            Copiar
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Manual PIX Key */}
                  <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                    <div>
                      <span className="text-slate-500">Chave PIX: </span>
                      <strong className="font-mono text-slate-800">
                        {order.pixKeyUsed}
                      </strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(order.pixKeyUsed, 'key')}
                      className="font-bold text-emerald-700 hover:underline"
                    >
                      {copiedKey ? 'Copiada!' : 'Copiar chave'}
                    </button>
                  </div>

                  {order.paymentMeta?.paymentInstructions && (
                    <p className="text-xs leading-relaxed text-slate-600">
                      {order.paymentMeta.paymentInstructions}
                    </p>
                  )}

                  {/* Notify Admin ("Já fiz o PIX") */}
                  <div className="space-y-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-emerald-900">
                      Já realizou o pagamento?
                    </p>

                    {paymentNotifiedMsg || order.paymentNotifiedAt ? (
                      <div
                        role="status"
                        aria-live="polite"
                        className="flex items-start gap-2 rounded-xl border border-emerald-300 bg-white p-3 text-xs font-medium text-emerald-900"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <span>
                          {paymentNotifiedMsg ||
                            `Aviso enviado em ${formatDateBR(
                              order.paymentNotifiedAt,
                            )}! Sua reserva está protegida contra expiração automática enquanto o administrador confere o PIX.`}
                        </span>
                      </div>
                    ) : (
                      <>
                        {notifyError && (
                          <p
                            role="alert"
                            className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
                          >
                            {notifyError}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50">
                            <Paperclip className="h-3.5 w-3.5" />
                            {receiptFile
                              ? receiptFile.name
                              : 'Anexar comprovante (opcional)'}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,application/pdf"
                              onChange={(e) =>
                                setReceiptFile(e.target.files?.[0] ?? null)
                              }
                              className="sr-only"
                            />
                          </label>
                          {receiptFile && (
                            <button
                              type="button"
                              onClick={() => setReceiptFile(null)}
                              className="text-xs font-semibold text-rose-600 hover:underline"
                            >
                              Remover
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={notifyingPayment}
                          onClick={handleNotifyPayment}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <Send className="h-4 w-4" />
                          {notifyingPayment
                            ? 'Enviando aviso...'
                            : 'Já fiz o PIX! Avisar para aprovação'}
                        </button>
                      </>
                    )}
                  </div>

                  {whatsappClean && (
                    <a
                      href={`https://wa.me/${whatsappClean}?text=${whatsappMessage}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-green-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-green-700"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Enviar Comprovante no WhatsApp
                    </a>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Order Summary & Ticket Numbers */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-500">Campanha</p>
                <Link
                  href={`/rifas/${order.raffle.slug}`}
                  className="text-base font-bold text-slate-900 hover:text-emerald-700"
                >
                  {order.raffle.title}
                </Link>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold text-slate-500">
                  Total ({order.quantity} cotas)
                </p>
                <p className="text-base font-black text-slate-900">
                  {formatBRL(order.totalAmountReais)}
                </p>
              </div>
            </div>

            <div className="mt-4 border-t border-slate-200 pt-4">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                Seus Números da Sorte
              </p>
              <div className="flex flex-wrap gap-2">
                {order.ticketNumbersFormatted.map((num) => (
                  <span
                    key={num}
                    className={`rounded-lg px-3 py-1.5 font-mono text-xs font-extrabold ${
                      order.status === 'PAID'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white text-slate-800 ring-1 ring-slate-200'
                    }`}
                  >
                    #{num}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 text-sm">
            <Link
              href="/meus-bilhetes"
              className="font-semibold text-slate-600 hover:text-emerald-700"
            >
              ← Ver todos os meus pedidos
            </Link>
            <Link
              href={`/rifas/${order.raffle.slug}`}
              className="font-semibold text-emerald-700 hover:underline"
            >
              Voltar para a rifa →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
