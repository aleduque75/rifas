'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Bot, Eye, EyeOff, Save, Send } from 'lucide-react';
import { PixSettings, TelegramTestResult } from '@/types';
import { apiRequest } from '@/lib/api';

export default function AdminSettingsPage() {
  const [pixKey, setPixKey] = useState('');
  const [merchantName, setMerchantName] = useState('');
  const [merchantCity, setMerchantCity] = useState('');
  const [expirationMinutes, setExpirationMinutes] = useState('30');
  const [whatsappSupport, setWhatsappSupport] = useState('');
  const [paymentInstructions, setPaymentInstructions] = useState('');
  const [telegramBotToken, setTelegramBotToken] = useState('');
  const [telegramAdminChatId, setTelegramAdminChatId] = useState('');
  const [telegramTokenFromEnv, setTelegramTokenFromEnv] = useState(false);
  const [telegramChatIdFromEnv, setTelegramChatIdFromEnv] = useState(false);
  const [showBotToken, setShowBotToken] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingTelegram, setTestingTelegram] = useState(false);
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
        setTelegramBotToken(data.telegramBotToken || '');
        setTelegramAdminChatId(data.telegramAdminChatId || '');
        setTelegramTokenFromEnv(Boolean(data.telegramTokenFromEnv));
        setTelegramChatIdFromEnv(Boolean(data.telegramChatIdFromEnv));
      })
      .finally(() => setLoading(false));
  }, []);

  const persistSettings = async () => {
    const updated = await apiRequest<PixSettings>('/admin/settings/pix', {
      method: 'PUT',
      auth: true,
      body: {
        pixKey,
        merchantName,
        merchantCity,
        expirationMinutes: Number(expirationMinutes),
        whatsappSupport: whatsappSupport.trim() || undefined,
        paymentInstructions: paymentInstructions.trim() || undefined,
        telegramBotToken: telegramBotToken.trim() || undefined,
        telegramAdminChatId: telegramAdminChatId.trim() || undefined,
      },
    });
    setTelegramTokenFromEnv(Boolean(updated.telegramTokenFromEnv));
    setTelegramChatIdFromEnv(Boolean(updated.telegramChatIdFromEnv));
    return updated;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await persistSettings();
      setMessage({
        type: 'success',
        text: 'Configurações PIX e Telegram atualizadas com sucesso!',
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

  const handleTestTelegram = async () => {
    setTestingTelegram(true);
    setMessage(null);
    try {
      await persistSettings();
      const result = await apiRequest<TelegramTestResult>(
        '/admin/telegram/test',
        {
          method: 'POST',
          auth: true,
        },
      );
      setMessage({
        type: result.ok ? 'success' : 'error',
        text: result.message,
      });
    } catch (err) {
      setMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Erro ao testar conexão com o bot do Telegram.',
      });
    } finally {
      setTestingTelegram(false);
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

        {/* Telegram Bot Integration */}
        <div className="space-y-4 rounded-2xl border border-sky-200 bg-sky-50/60 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-600 text-white">
                <Bot className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Bot do Telegram (Alertas &amp; Baixa PIX)
                </h2>
                <p className="text-xs text-slate-600">
                  Receba alertas instantâneos de reservas e pagamentos e dê
                  baixa no PIX com 1 clique pelo Telegram.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={testingTelegram || saving}
              onClick={handleTestTelegram}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 bg-white px-3.5 py-2 text-xs font-bold text-sky-700 shadow-sm transition hover:bg-sky-50 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {testingTelegram ? 'Testando...' : 'Salvar e Testar Bot'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="telegram-bot-token"
                className="block text-sm font-semibold text-slate-700"
              >
                Token do Bot (@BotFather)
              </label>
              <div className="relative mt-1.5">
                <input
                  id="telegram-bot-token"
                  type={showBotToken ? 'text' : 'password'}
                  value={telegramBotToken}
                  onChange={(e) => setTelegramBotToken(e.target.value)}
                  placeholder={
                    telegramTokenFromEnv
                      ? 'Já configurado via variável de ambiente (.env)'
                      : '123456789:AA...'
                  }
                  autoComplete="off"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-3.5 pr-10 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowBotToken((v) => !v)}
                  aria-label={
                    showBotToken ? 'Ocultar token' : 'Mostrar token'
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                >
                  {showBotToken ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {telegramTokenFromEnv && !telegramBotToken && (
                <p className="mt-1 text-xs font-medium text-emerald-700">
                  Usando TELEGRAM_BOT_TOKEN do servidor (.env).
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="telegram-chat-id"
                className="block text-sm font-semibold text-slate-700"
              >
                Seu Chat ID no Telegram
              </label>
              <input
                id="telegram-chat-id"
                type="text"
                value={telegramAdminChatId}
                onChange={(e) => setTelegramAdminChatId(e.target.value)}
                placeholder={
                  telegramChatIdFromEnv
                    ? 'Já configurado via variável de ambiente (.env)'
                    : 'Ex: 123456789'
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm"
              />
              <p className="mt-1 text-xs text-slate-600">
                Abra seu bot no Telegram, clique em <strong>Começar</strong> e
                envie <code>/id</code> para ver seu número (aceita vários
                separados por vírgula).
              </p>
            </div>
          </div>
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
