'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { Raffle } from '@/types';
import { apiRequest } from '@/lib/api';
import { RaffleCard } from '@/components/raffle/RaffleCard';

export default function HomePage() {
  const [raffles, setRaffles] = useState<Raffle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<Raffle[]>('/raffles')
      .then(setRaffles)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const activeRaffles = raffles.filter((r) => r.status === 'ACTIVE');
  const finishedRaffles = raffles.filter((r) => r.status === 'FINISHED');

  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 text-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              Pagamento facilitado via PIX QR Code
            </span>
            <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-5xl">
              Escolha seus números da sorte e concorra a prêmios incríveis.
            </h1>
            <p className="mt-4 text-base text-slate-300 sm:text-lg">
              Selecione cotas manualmente na grade ou aproveite pacotes
              promocionais com desconto. Reserva imediata com pagamento via PIX.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href="#rifas-ativas"
                className="rounded-xl bg-emerald-500 px-6 py-3 text-sm font-extrabold text-slate-950 shadow-lg transition hover:bg-emerald-400"
              >
                Ver Rifas Ativas
              </a>
              <Link
                href="/meus-bilhetes"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-700"
              >
                <Search className="h-4 w-4" />
                Consultar Meus Bilhetes
              </Link>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              {
                icon: QrCode,
                title: '1. Reserve & Pague no PIX',
                desc: 'QR Code padrão BACEN e Copia e Cola gerados instantaneamente.',
              },
              {
                icon: ShieldCheck,
                title: '2. Confirmação Transparente',
                desc: 'Suas cotas ficam reservadas com proteção contra duplicidade.',
              },
              {
                icon: Trophy,
                title: '3. Sorteio Verificável',
                desc: 'Acompanhe o resultado e consulte seus bilhetes a qualquer momento.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur"
              >
                <item.icon className="h-5 w-5 text-emerald-400" />
                <h2 className="mt-2.5 text-sm font-bold text-white">
                  {item.title}
                </h2>
                <p className="mt-1 text-xs text-slate-300">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Active Raffles */}
      <section
        id="rifas-ativas"
        className="mx-auto max-w-6xl px-4 py-12 sm:px-6"
      >
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-black text-slate-900">
              Rifas em Andamento
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Clique em uma campanha para ver os pacotes promocionais e a grade
              de números.
            </p>
          </div>
        </div>

        {loading && (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800"
          >
            Não foi possível carregar as rifas: {error}
          </div>
        )}

        {!loading && !error && activeRaffles.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-slate-400" />
            <h3 className="mt-3 text-base font-bold text-slate-800">
              Nenhuma rifa ativa no momento
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Novas campanhas serão publicadas em breve.
            </p>
          </div>
        )}

        {activeRaffles.length > 0 && (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {activeRaffles.map((raffle) => (
              <RaffleCard key={raffle.id} raffle={raffle} />
            ))}
          </div>
        )}
      </section>

      {/* Finished Raffles / Winners */}
      {finishedRaffles.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
          <div className="mb-6">
            <h2 className="text-2xl font-black text-slate-900">
              Últimos Sorteios Realizados
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Confira os ganhadores das campanhas anteriores.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {finishedRaffles.map((raffle) => (
              <RaffleCard key={raffle.id} raffle={raffle} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
