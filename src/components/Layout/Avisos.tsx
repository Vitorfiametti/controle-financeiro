import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { Aviso } from '@/lib/utils/avisos';
import { formatCurrency } from '@/lib/utils';

const CHAVE_LIDOS = 'contafy:avisosLidos';

function lerLidos(): string[] {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_LIDOS) || '[]');
  } catch {
    return [];
  }
}

const COR: Record<Aviso['nivel'], string> = {
  alerta: 'bg-red-500',
  atencao: 'bg-yellow-500',
  info: 'bg-blue-500',
};

/** Sininho da barra superior com a lista de avisos */
export default function Avisos({ dark }: { dark: boolean }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [lidos, setLidos] = useState<string[]>([]);
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLidos(lerLidos());
    fetch('/api/avisos')
      .then((r) => (r.ok ? r.json() : []))
      .then((lista) => setAvisos(Array.isArray(lista) ? lista : []))
      .catch(() => {});
  }, []);

  // Fecha ao clicar fora ou apertar Esc
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => {
      if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false);
    document.addEventListener('mousedown', fora);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', fora);
      document.removeEventListener('keydown', esc);
    };
  }, [aberto]);

  const naoLidos = avisos.filter((a) => !lidos.includes(a.id));

  const salvarLidos = (ids: string[]) => {
    // Guarda só os ids que ainda existem (a lista não cresce para sempre)
    const atuais = new Set(avisos.map((a) => a.id));
    const novos = Array.from(new Set([...lidos, ...ids])).filter((id) => atuais.has(id));
    setLidos(novos);
    try {
      localStorage.setItem(CHAVE_LIDOS, JSON.stringify(novos));
    } catch {}
  };

  return (
    <div className="relative" ref={caixa}>
      <button
        onClick={() => setAberto((v) => !v)}
        className={`relative rounded-lg border p-2 transition-colors ${
          dark ? 'border-slate-700 text-slate-300 hover:bg-white/5' : 'border-slate-200 text-slate-600 hover:bg-slate-100'
        }`}
        title="Avisos"
        aria-label={`Avisos${naoLidos.length ? `: ${naoLidos.length} não lidos` : ''}`}
        aria-expanded={aberto}
      >
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 00-4-5.7V5a2 2 0 10-4 0v.3A6 6 0 006 11v3.2c0 .5-.2 1-.6 1.4L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>
        {naoLidos.length > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white">
            {naoLidos.length > 9 ? '9+' : naoLidos.length}
          </span>
        )}
      </button>

      {aberto && (
        <div className="absolute right-0 top-12 z-50 w-[min(92vw,380px)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-semibold text-slate-800">Avisos</p>
            {naoLidos.length > 0 && (
              <button onClick={() => salvarLidos(avisos.map((a) => a.id))} className="text-xs font-medium text-brand-700 hover:underline">
                Marcar todos como lidos
              </button>
            )}
          </div>

          {avisos.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-2xl">✅</p>
              <p className="mt-1 text-sm text-slate-600">Tudo em dia por aqui.</p>
            </div>
          ) : (
            <ul className="max-h-[60vh] overflow-y-auto">
              {avisos.map((a) => {
                const lido = lidos.includes(a.id);
                return (
                  <li key={a.id} className="border-b border-slate-100 last:border-0">
                    <Link
                      href={a.href}
                      onClick={() => {
                        salvarLidos([a.id]);
                        setAberto(false);
                      }}
                      className={`flex gap-3 px-4 py-3 hover:bg-slate-50 ${lido ? 'opacity-60' : ''}`}
                    >
                      <span className="relative text-lg leading-none">
                        {a.icone}
                        {!lido && <span className={`absolute -right-1 -top-1 h-2 w-2 rounded-full ${COR[a.nivel]}`} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-slate-800">{a.titulo}</span>
                        <span className="block text-xs text-slate-500">
                          {a.detalhe}
                          {a.valor !== undefined && `${a.detalhe ? ': ' : ''}${formatCurrency(a.valor)}`}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
