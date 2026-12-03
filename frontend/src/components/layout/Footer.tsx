import { ShieldCheck, Ticket } from 'lucide-react';

export function Footer() {
  const appName = process.env.NEXT_PUBLIC_APP_NAME || 'RifaPrime';
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:px-6">
        <div className="flex items-center gap-2 font-semibold text-slate-700">
          <Ticket className="h-4 w-4 text-emerald-600" />
          <span>{appName}</span>
          <span className="font-normal text-slate-400">
            © {new Date().getFullYear()}
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <span>Pagamentos via PIX padrão BACEN • Cotas verificadas</span>
        </div>
      </div>
    </footer>
  );
}
