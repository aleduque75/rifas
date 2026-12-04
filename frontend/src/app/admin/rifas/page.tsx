'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ClipboardList,
  ExternalLink,
  ImagePlus,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Trophy,
  UploadCloud,
} from 'lucide-react';
import { Raffle, RaffleStatus, ResetRaffleResponse } from '@/types';
import { apiRequest, apiUploadFile } from '@/lib/api';
import { formatBRL, RAFFLE_STATUS_META } from '@/lib/format';
import { ModalDialog } from '@/components/ui/ModalDialog';

interface PackageDraft {
  name: string;
  quantity: number;
  totalPriceReais: number;
  isPopular: boolean;
}

function toDatetimeLocal(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function slugifyText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export default function AdminRafflesPage() {
  const [raffles, setRaffles] = useState<Raffle[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingRaffle, setEditingRaffle] = useState<Raffle | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [prizeDescription, setPrizeDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [ticketPriceReais, setTicketPriceReais] = useState('10');
  const [totalTickets, setTotalTickets] = useState('200');
  const [maxTicketsPerOrder, setMaxTicketsPerOrder] = useState('50');
  const [status, setStatus] = useState<RaffleStatus>('ACTIVE');
  const [drawDate, setDrawDate] = useState('');
  const [packages, setPackages] = useState<PackageDraft[]>([
    { name: 'Combo 10 Cotas', quantity: 10, totalPriceReais: 85, isPopular: true },
  ]);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadInfo, setUploadInfo] = useState<string | null>(null);

  // Draw Modal
  const [drawRaffle, setDrawRaffle] = useState<Raffle | null>(null);
  const [manualWinNum, setManualWinNum] = useState('');
  const [drawing, setDrawing] = useState(false);

  // Reset History Modal
  const [resetRaffle, setResetRaffle] = useState<Raffle | null>(null);
  const [resetActivate, setResetActivate] = useState(true);
  const [resetting, setResetting] = useState(false);

  const loadRaffles = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<Raffle[]>('/admin/raffles', { auth: true });
      setRaffles(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRaffles();
  }, [loadRaffles]);

  const openCreateModal = () => {
    setEditingRaffle(null);
    setTitle('');
    setSlug('');
    setSlugTouched(false);
    setUploadInfo(null);
    setDescription('');
    setPrizeDescription('');
    setImageUrl('');
    setTicketPriceReais('10');
    setTotalTickets('200');
    setMaxTicketsPerOrder('50');
    setStatus('ACTIVE');
    setDrawDate('');
    setPackages([
      { name: 'Combo 10 Cotas', quantity: 10, totalPriceReais: 85, isPopular: true },
    ]);
    setFormOpen(true);
  };

  const openEditModal = (raffle: Raffle) => {
    setEditingRaffle(raffle);
    setTitle(raffle.title);
    setSlug(raffle.slug);
    setSlugTouched(false);
    setUploadInfo(null);
    setDescription(raffle.description);
    setPrizeDescription(raffle.prizeDescription);
    setImageUrl(raffle.imageUrl || '');
    setTicketPriceReais(String(raffle.ticketPriceReais));
    setTotalTickets(String(raffle.totalTickets));
    setMaxTicketsPerOrder(String(raffle.maxTicketsPerOrder));
    setStatus(raffle.status);
    setDrawDate(toDatetimeLocal(raffle.drawDate));
    setPackages(
      raffle.packages.map((p) => ({
        name: p.name,
        quantity: p.quantity,
        totalPriceReais: p.totalPriceReais,
        isPopular: p.isPopular,
      })),
    );
    setFormOpen(true);
  };

  const handleUploadImage = async (file: File | undefined) => {
    if (!file) return;
    setUploadingImage(true);
    setUploadInfo(null);
    setFeedback(null);
    try {
      const result = await apiUploadFile<{
        url: string;
        key: string;
        provider: 'cloudflare-r2' | 'local';
      }>('/admin/uploads/image', file);
      setImageUrl(result.url);
      setUploadInfo(
        result.provider === 'cloudflare-r2'
          ? 'Imagem enviada para Cloudflare R2!'
          : 'Imagem salva localmente (configure R2_* no .env para enviar ao Cloudflare R2).',
      );
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : 'Erro ao enviar imagem.',
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveRaffle = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const validPackages = packages.filter(
        (p) => p.name.trim() && p.quantity >= 2,
      );

      if (editingRaffle) {
        await apiRequest(`/admin/raffles/${editingRaffle.id}`, {
          method: 'PATCH',
          auth: true,
          body: {
            title,
            slug: slug.trim() || undefined,
            description,
            prizeDescription,
            imageUrl: imageUrl.trim() || null,
            ticketPriceReais: Number(ticketPriceReais),
            totalTickets: Number(totalTickets),
            maxTicketsPerOrder: Number(maxTicketsPerOrder),
            status,
            drawDate: drawDate ? new Date(drawDate).toISOString() : null,
            packages: validPackages,
          },
        });
        setFeedback(`Rifa "${title}" atualizada com sucesso!`);
      } else {
        await apiRequest('/admin/raffles', {
          method: 'POST',
          auth: true,
          body: {
            title,
            slug: slug.trim() || undefined,
            description,
            prizeDescription,
            imageUrl: imageUrl.trim() || undefined,
            ticketPriceReais: Number(ticketPriceReais),
            totalTickets: Number(totalTickets),
            maxTicketsPerOrder: Number(maxTicketsPerOrder),
            status,
            drawDate: drawDate ? new Date(drawDate).toISOString() : undefined,
            packages: validPackages,
          },
        });
        setFeedback('Rifa criada e publicada com sucesso!');
      }

      setFormOpen(false);
      setEditingRaffle(null);
      await loadRaffles();
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : 'Erro ao salvar rifa.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (raffle: Raffle) => {
    const nextStatus: RaffleStatus =
      raffle.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
    try {
      await apiRequest(`/admin/raffles/${raffle.id}`, {
        method: 'PATCH',
        auth: true,
        body: { status: nextStatus },
      });
      setFeedback(
        `Status de "${raffle.title}" alterado para ${RAFFLE_STATUS_META[nextStatus].label}.`,
      );
      await loadRaffles();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erro ao atualizar.');
    }
  };

  const handleDelete = async (raffle: Raffle) => {
    try {
      await apiRequest(`/admin/raffles/${raffle.id}`, {
        method: 'DELETE',
        auth: true,
      });
      setFeedback(`Rifa "${raffle.title}" excluída.`);
      await loadRaffles();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erro ao excluir.');
    }
  };

  const handleDrawWinner = async (e: FormEvent) => {
    e.preventDefault();
    if (!drawRaffle) return;
    setDrawing(true);
    setFeedback(null);
    try {
      const updated = await apiRequest<Raffle>(
        `/admin/raffles/${drawRaffle.id}/draw`,
        {
          method: 'POST',
          auth: true,
          body: manualWinNum.trim()
            ? { winningNumber: Number(manualWinNum) }
            : {},
        },
      );
      setDrawRaffle(null);
      setManualWinNum('');
      setFeedback(
        `Sorteio realizado! Ganhador: ${updated.winner?.name} (Cota #${updated.winningNumberFormatted}).`,
      );
      await loadRaffles();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erro ao sortear.');
    } finally {
      setDrawing(false);
    }
  };

  const openResetModal = (raffle: Raffle) => {
    setResetRaffle(raffle);
    setResetActivate(true);
  };

  const handleResetRaffle = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetRaffle) return;
    setResetting(true);
    setFeedback(null);
    try {
      const result = await apiRequest<ResetRaffleResponse>(
        `/admin/raffles/${resetRaffle.id}/reset`,
        {
          method: 'POST',
          auth: true,
          body: { activateImmediately: resetActivate },
        },
      );
      const nextStatusLabel = RAFFLE_STATUS_META[result.raffle.status].label;
      setFeedback(
        `Rifa "${resetRaffle.title}" zerada! ${result.deletedOrdersCount} pedido(s) e ${result.deletedTicketsCount} cota(s) removidos do histórico. Status atual: ${nextStatusLabel}.`,
      );
      setResetRaffle(null);
      await loadRaffles();
    } catch (err) {
      setFeedback(
        err instanceof Error
          ? err.message
          : 'Erro ao zerar histórico da rifa.',
      );
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">
            Gerenciar Rifas
          </h1>
          <p className="text-sm text-slate-600">
            Crie campanhas, gerencie pacotes promocionais e realize sorteios.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          Nova Rifa
        </button>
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

      {loading ? (
        <div className="h-56 animate-pulse rounded-2xl bg-white" />
      ) : (
        <div className="space-y-4">
          {raffles.map((raffle) => {
            const statusMeta = RAFFLE_STATUS_META[raffle.status];
            return (
              <div
                key={raffle.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">
                        {formatBRL(raffle.ticketPriceReais)}/cota •{' '}
                        {raffle.totalTickets} cotas
                      </span>
                    </div>
                    <h2 className="mt-1 text-lg font-bold text-slate-900">
                      {raffle.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Pagas: <strong>{raffle.stats.soldCount}</strong> •
                      Reservadas: <strong>{raffle.stats.reservedCount}</strong>{' '}
                      • Livres: <strong>{raffle.stats.availableCount}</strong> (
                      {raffle.stats.progressPercent}%)
                    </p>
                    {raffle.winner && (
                      <p className="mt-1.5 text-xs font-bold text-amber-700">
                        🏆 Ganhador: {raffle.winner.name} (Cota #
                        {raffle.winningNumberFormatted})
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/admin/rifas/${raffle.id}/relatorio`}
                      className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                    >
                      <ClipboardList className="h-3.5 w-3.5" />
                      Relatório
                    </Link>

                    <Link
                      href={`/rifas/${raffle.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Ver página
                    </Link>

                    {raffle.status !== 'FINISHED' && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditModal(raffle)}
                          className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Editar
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleStatus(raffle)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {raffle.status === 'ACTIVE' ? (
                            <>
                              <Pause className="h-3.5 w-3.5" />
                              Pausar
                            </>
                          ) : (
                            <>
                              <Play className="h-3.5 w-3.5" />
                              Ativar
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setDrawRaffle(raffle)}
                          className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-600"
                        >
                          <Trophy className="h-3.5 w-3.5" />
                          Sortear
                        </button>
                      </>
                    )}

                    {raffle.stats.soldCount === 0 &&
                      raffle.stats.reservedCount === 0 && (
                        <button
                          type="button"
                          onClick={() => handleDelete(raffle)}
                          aria-label={`Excluir rifa ${raffle.title}`}
                          className="rounded-xl border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Raffle Modal */}
      <ModalDialog
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingRaffle(null);
        }}
        title={
          editingRaffle ? `Editar Rifa — ${editingRaffle.title}` : 'Criar Nova Rifa'
        }
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveRaffle} className="space-y-4">
          <div>
            <label
              htmlFor="raffle-title"
              className="block text-xs font-bold text-slate-700"
            >
              Título da Rifa *
            </label>
            <input
              id="raffle-title"
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => {
                const nextTitle = e.target.value;
                setTitle(nextTitle);
                if (!slugTouched) {
                  setSlug(slugifyText(nextTitle));
                }
              }}
              placeholder="Ex: Honda CG 160 Fan 0km ou R$ 18.000 no PIX"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="raffle-slug"
              className="block text-xs font-bold text-slate-700"
            >
              Link da Rifa (URL)
            </label>
            <div className="mt-1 flex items-center overflow-hidden rounded-xl border border-slate-300 bg-slate-50">
              <span className="px-3 text-xs font-medium text-slate-500">
                /rifas/
              </span>
              <input
                id="raffle-slug"
                type="text"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
                placeholder="ex: rifa-pix-1000"
                className="w-full border-l border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-800"
              />
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Atualiza automaticamente ao mudar o título, ou digite o link que
              preferir.
            </p>
          </div>

          <div>
            <label
              htmlFor="raffle-prize"
              className="block text-xs font-bold text-slate-700"
            >
              Descrição do Prêmio *
            </label>
            <input
              id="raffle-prize"
              type="text"
              required
              minLength={5}
              value={prizeDescription}
              onChange={(e) => setPrizeDescription(e.target.value)}
              placeholder="Ex: 1x Moto 0km entregue em todo Brasil ou PIX na conta"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="raffle-desc"
              className="block text-xs font-bold text-slate-700"
            >
              Regulamento / Descrição Completa *
            </label>
            <textarea
              id="raffle-desc"
              required
              minLength={10}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explique as regras do sorteio, entrega e detalhes..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="raffle-price"
                className="block text-xs font-bold text-slate-700"
              >
                Valor por cota (R$) *
              </label>
              <input
                id="raffle-price"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={ticketPriceReais}
                onChange={(e) => setTicketPriceReais(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="raffle-total"
                className="block text-xs font-bold text-slate-700"
              >
                Total de cotas *
              </label>
              <input
                id="raffle-total"
                type="number"
                min="10"
                max="100000"
                required
                value={totalTickets}
                onChange={(e) => setTotalTickets(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="raffle-max"
                className="block text-xs font-bold text-slate-700"
              >
                Máx. cotas / pedido
              </label>
              <input
                id="raffle-max"
                type="number"
                min="1"
                max="500"
                required
                value={maxTicketsPerOrder}
                onChange={(e) => setMaxTicketsPerOrder(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Image Upload (Cloudflare R2) + URL + Draw Date */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-600">
                <ImagePlus className="h-4 w-4 text-emerald-600" />
                Imagem da Rifa (Cloudflare R2)
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-700">
                <UploadCloud className="h-4 w-4" />
                {uploadingImage ? 'Enviando...' : 'Subir Imagem'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  disabled={uploadingImage}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    handleUploadImage(file);
                    e.target.value = '';
                  }}
                  className="sr-only"
                />
              </label>
            </div>

            {uploadInfo && (
              <p className="text-xs font-semibold text-emerald-700">
                {uploadInfo}
              </p>
            )}

            {imageUrl && (
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2">
                <img
                  src={imageUrl}
                  alt="Pré-visualização da rifa"
                  className="h-16 w-24 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-slate-600">
                    {imageUrl}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setImageUrl('');
                      setUploadInfo(null);
                    }}
                    className="mt-1 text-xs font-semibold text-rose-600 hover:underline"
                  >
                    Remover imagem
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="raffle-image"
                  className="block text-xs font-bold text-slate-700"
                >
                  Ou cole uma URL direta (opcional)
                </label>
                <input
                  id="raffle-image"
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://cdn.dk3.online/..."
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="raffle-date"
                  className="block text-xs font-bold text-slate-700"
                >
                  Data prevista do sorteio
                </label>
                <input
                  id="raffle-date"
                  type="datetime-local"
                  value={drawDate}
                  onChange={(e) => setDrawDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Packages Builder */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
                Pacotes Promocionais
              </span>
              <button
                type="button"
                onClick={() =>
                  setPackages((prev) => [
                    ...prev,
                    { name: '', quantity: 5, totalPriceReais: 40, isPopular: false },
                  ])
                }
                className="text-xs font-bold text-emerald-700 hover:underline"
              >
                + Adicionar pacote
              </button>
            </div>
            <div className="space-y-2">
              {packages.map((pkg, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 items-center gap-2"
                >
                  <input
                    type="text"
                    placeholder="Nome"
                    value={pkg.name}
                    onChange={(e) =>
                      setPackages((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, name: e.target.value } : item,
                        ),
                      )
                    }
                    className="col-span-5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    min="2"
                    placeholder="Qtd"
                    value={pkg.quantity}
                    onChange={(e) =>
                      setPackages((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, quantity: Number(e.target.value) }
                            : item,
                        ),
                      )
                    }
                    className="col-span-3 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="Preço R$"
                    value={pkg.totalPriceReais}
                    onChange={(e) =>
                      setPackages((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                totalPriceReais: Number(e.target.value),
                              }
                            : item,
                        ),
                      )
                    }
                    className="col-span-3 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setPackages((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="col-span-1 text-center text-rose-500 hover:text-rose-700"
                    aria-label="Remover pacote"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>

          {editingRaffle && (
            <details className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <summary className="cursor-pointer select-none font-bold text-slate-500 hover:text-rose-700">
                Opções avançadas (Zona de perigo)
              </summary>
              <div className="mt-3 flex flex-col gap-3 border-t border-slate-200 pt-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-slate-600">
                  Apaga todos os pedidos, cotas e sorteios anteriores desta rifa
                  para recomeçar do zero.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const target = editingRaffle;
                    setFormOpen(false);
                    setEditingRaffle(null);
                    openResetModal(target);
                  }}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Zerar histórico da rifa
                </button>
              </div>
            </details>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingRaffle(null);
              }}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving
                ? 'Salvando...'
                : editingRaffle
                  ? 'Salvar Alterações'
                  : 'Publicar Rifa'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Draw Winner Modal */}
      <ModalDialog
        open={Boolean(drawRaffle)}
        onClose={() => {
          setDrawRaffle(null);
          setManualWinNum('');
        }}
        title={`Realizar Sorteio — ${drawRaffle?.title}`}
      >
        <form onSubmit={handleDrawWinner} className="space-y-4">
          <p className="text-sm text-slate-600">
            Você pode informar o número vencedor oficial (ex: extraído da
            Loteria Federal) ou deixar em branco para realizar um{' '}
            <strong>sorteio aleatório criptográfico</strong> apenas entre as
            cotas com pagamento confirmado ({drawRaffle?.stats.soldCount}{' '}
            pagas).
          </p>

          <div>
            <label
              htmlFor="draw-winning-number"
              className="block text-xs font-bold text-slate-700"
            >
              Número sorteado manualmente (opcional)
            </label>
            <input
              id="draw-winning-number"
              type="number"
              min="1"
              max={drawRaffle?.totalTickets}
              value={manualWinNum}
              onChange={(e) => setManualWinNum(e.target.value)}
              placeholder="Deixe vazio para sorteio aleatório automático"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDrawRaffle(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={drawing}
              className="rounded-xl bg-amber-500 px-5 py-2 text-sm font-bold text-white hover:bg-amber-600 disabled:opacity-50"
            >
              {drawing ? 'Sorteando...' : 'Finalizar e Anunciar Ganhador'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Reset History Confirmation Modal */}
      <ModalDialog
        open={Boolean(resetRaffle)}
        onClose={() => {
          if (!resetting) setResetRaffle(null);
        }}
        title={`Zerar e Limpar Histórico — ${resetRaffle?.title}`}
      >
        {resetRaffle && (
          <form onSubmit={handleResetRaffle} className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div className="space-y-1.5">
                <p className="font-bold">
                  Esta ação é permanente e limpa todo o histórico desta rifa:
                </p>
                <ul className="list-disc space-y-1 pl-4 text-xs text-rose-800">
                  <li>
                    Apaga <strong>todos os pedidos</strong> desta rifa
                    (pendentes, pagos, cancelados e expirados) do histórico e do
                    painel.
                  </li>
                  <li>
                    Libera <strong>todas as {resetRaffle.totalTickets} cotas</strong>{' '}
                    (atualmente {resetRaffle.stats.soldCount} paga(s) e{' '}
                    {resetRaffle.stats.reservedCount} reservada(s)).
                  </li>
                  <li>Remove qualquer ganhador ou sorteio anterior.</li>
                  <li>
                    Mantém intactos título, imagem, valor, pacotes e descrição
                    da rifa.
                  </li>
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
                  Deixa a rifa com status <strong>Ativa</strong> e pronta para
                  receber reservas reais agora mesmo.
                </span>
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                autoFocus
                disabled={resetting}
                onClick={() => setResetRaffle(null)}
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
        )}
      </ModalDialog>
    </div>
  );
}
