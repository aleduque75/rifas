import Link from 'next/link';
import { Calendar, Sparkles, Trophy } from 'lucide-react';
import { Raffle } from '@/types';
import { formatBRL, formatDateBR, RAFFLE_STATUS_META } from '@/lib/format';

export function RaffleCard({ raffle }: { raffle: Raffle }) {
  const statusMeta = RAFFLE_STATUS_META[raffle.status];
  const isFinished = raffle.status === 'FINISHED';

  return (
    <Link
      href={`/rifas/${raffle.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
    >
      <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-slate-950">
        {raffle.imageUrl ? (
          <>
            <img
              src={raffle.imageUrl}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-xl"
            />
            <img
              src={raffle.imageUrl}
              alt={raffle.title}
              className="relative z-10 h-full w-full object-contain transition duration-300 group-hover:scale-[1.03]"
            />
          </>
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-emerald-600 to-teal-800 text-white">
            <Trophy className="h-14 w-14 opacity-80" />
          </div>
        )}

        <div className="absolute left-3 top-3 z-20 flex items-center gap-2">
          <span
            className={`rounded-full border px-2.5 py-1 text-xs font-semibold backdrop-blur ${statusMeta.badgeClass}`}
          >
            {statusMeta.label}
          </span>
          {raffle.packages.length > 0 && !isFinished && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-1 text-xs font-bold text-white shadow-sm">
              <Sparkles className="h-3 w-3" />
              Combos OFF
            </span>
          )}
        </div>

        <div className="absolute bottom-3 right-3 z-20 rounded-xl bg-slate-900/85 px-3 py-1.5 text-sm font-extrabold text-white backdrop-blur">
          {formatBRL(raffle.ticketPriceReais)}
          <span className="ml-1 text-xs font-normal text-slate-300">/cota</span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="line-clamp-2 text-lg font-bold text-slate-900 transition group-hover:text-emerald-700">
          {raffle.title}
        </h3>
        <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">
          {raffle.prizeDescription}
        </p>

        {isFinished && raffle.winner ? (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
            <Trophy className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Ganhador: <strong>{raffle.winner.name}</strong> (Cota{' '}
              <strong>#{raffle.winningNumberFormatted}</strong>)
            </span>
          </div>
        ) : (
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600">
              <span>
                {raffle.stats.soldCount} de {raffle.totalTickets} cotas pagas
              </span>
              <span className="font-bold text-emerald-700">
                {raffle.stats.progressPercent}%
              </span>
            </div>
            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all"
                style={{ width: `${Math.max(4, raffle.stats.progressPercent)}%` }}
              />
            </div>
          </div>
        )}

        <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            Sorteio: {formatDateBR(raffle.drawDate)}
          </span>
          <span className="font-semibold text-emerald-700 group-hover:underline">
            {isFinished ? 'Ver resultado →' : 'Participar →'}
          </span>
        </div>
      </div>
    </Link>
  );
}
