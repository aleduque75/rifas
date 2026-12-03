'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { PixSettings } from '@/types';
import { apiRequest } from '@/lib/api';

export default function AdminSettingsPage() {
  const [pixKey, setPixKey] = useState('');
  const [merchantName, setMerchantName] = useState('');
  const [merchantCity, setMerchantCity] = useState('');
  const [expirationMinutes, setExpirationMinutes] = useState('30');
  const [whatsappSupport, setWhatsappSupport] = useState('');
  const [paymentInstructions, setPaymentInstructions] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    apiRequest<PixSettings>('/admin/settings/pix', { auth: true })
      .then((data) => {
        setPixKey(data.pixKey);
        setMerchantName(data.merchantName);
        setMerchantCity(data.merchantCity);
        setExpirationMinutes(String(data.expirationMinutes));
        setWhatsappSupport(data.whatsappSupport || '');
        setPaymentInstructions(data.paymentInstructions || '');
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await apiRequest<PixSettings>('/admin/settings/pix', {
        method: 'PUT',
        auth: true,
        body: {
          pixKey,
          merchantName,
          merchantCity,
          expirationMinutes: Number(expirationMinutes),
          whatsappSupport: whatsappSupport.trim() || undefined,
          paymentInstructions: paymentInstructions.trim() || undefined,
        },
      });
      setMessage({
        type: 'success',
        text: 'Configurações PIX atualizadas! Todos os novos pedidos já usarão esta chave.',
      });
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao salvar.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-white" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">
          Configurações do PIX Estático
        </h1>
        <p className="text-sm text-slate-600">
          Estes dados são utilizados para gerar o QR Code BR Code padrão BACEN e
          o código Copia e Cola dos pedidos.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        {message && (
          <div
            role="status"
            aria-live="polite"
            className={`rounded-xl border px-4 py-3 text-sm font-medium ${
              message.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {message.text}
          </div>
        )}

        <div>
          <label
            htmlFor="pix-key"
            className="block text-sm font-semibold text-slate-700"
          >
            Chave PIX (CPF, CNPJ, E-mail, Telefone +55... ou Chave Aleatória) *
          </label>
          <input
            id="pix-key"
            type="text"
            required
            minLength={5}
            maxLength={77}
            value={pixKey}
            onChange={(e) => setPixKey(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="merchant-name"
              className="block text-sm font-semibold text-slate-700"
            >
              Nome do Recebedor (máx. 25 caracteres) *
            </label>
            <input
              id="merchant-name"
              type="text"
              required
              minLength={2}
              maxLength={25}
              value={merchantName}
              onChange={(e) => setMerchantName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="merchant-city"
              className="block text-sm font-semibold text-slate-700"
            >
              Cidade do Recebedor (máx. 15 caracteres) *
            </label>
            <input
              id="merchant-city"
              type="text"
              required
              minLength={2}
              maxLength={15}
              value={merchantCity}
              onChange={(e) => setMerchantCity(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="expiration-mins"
              className="block text-sm font-semibold text-slate-700"
            >
              Tempo de reserva (minutos) *
            </label>
            <input
              id="expiration-mins"
              type="number"
              min="5"
              max="1440"
              required
              value={expirationMinutes}
              onChange={(e) => setExpirationMinutes(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <p className="mt-1 text-xs text-slate-500">
              Pedidos não pagos neste prazo expiram automaticamente e liberam as
              cotas.
            </p>
          </div>

          <div>
            <label
              htmlFor="whatsapp-support"
              className="block text-sm font-semibold text-slate-700"
            >
              WhatsApp para envio de comprovante (com DDI 55)
            </label>
            <input
              id="whatsapp-support"
              type="tel"
              value={whatsappSupport}
              onChange={(e) => setWhatsappSupport(e.target.value)}
              placeholder="5511999999999"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="payment-instructions"
            className="block text-sm font-semibold text-slate-700"
          >
            Instruções exibidas na tela do QR Code
          </label>
          <textarea
            id="payment-instructions"
            rows={3}
            maxLength={500}
            value={paymentInstructions}
            onChange={(e) => setPaymentInstructions(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Salvando...' : 'Salvar Configurações'}
          </button>
        </div>
      </form>
    </div>
  );
}
