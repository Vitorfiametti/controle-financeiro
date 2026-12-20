import { useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';

/**
 * Card de primeiros passos, mostrado no painel enquanto a pessoa
 * ainda não tem nenhum lançamento.
 */
export default function BoasVindas({ onPronto }: { onPronto?: () => void }) {
  const [status, setStatus] = useState({ categorias: 0, formas: 0, metas: 0, orcamento: false });
  const [criando, setCriando] = useState(false);

  const carregar = async () => {
    const [cats, formas, metas] = await Promise.all([
      fetch('/api/categories').then((r) => (r.ok ? r.json() : [])),
      fetch('/api/payment-methods').then((r) => (r.ok ? r.json() : [])),
      fetch('/api/goals').then((r) => (r.ok ? r.json() : [])),
    ]);
    setStatus({
      categorias: cats.length,
      formas: formas.length,
      metas: metas.length,
      orcamento: cats.some((c: any) => c.budget),
    });
  };

  useEffect(() => {
    carregar().catch(() => {});
  }, []);

  const criarPadrao = async () => {
    setCriando(true);
    try {
      const r = await fetch('/api/onboarding', { method: 'POST' });
      const d = await r.json();
      if (!r.ok) throw new Error(d.message);
      toast.success(`Pronto! ${d.categorias} categorias e ${d.formas} formas de pagamento criadas.`);
      await carregar();
      onPronto?.();
    } catch (e: any) {
      toast.error(e.message || 'Erro ao criar');
    } finally {
      setCriando(false);
    }
  };

  const passos = [
    {
      feito: status.categorias > 0 && status.formas > 0,
      titulo: 'Categorias e formas de pagamento',
      desc: 'Comece com uma lista pronta (Mercado, Moradia, Salário, Pix...) e ajuste depois.',
      acao: (
        <button
          onClick={criarPadrao}
          disabled={criando}
          className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {criando ? 'Criando...' : 'Criar lista pronta'}
        </button>
      ),
    },
    {
      feito: false,
      titulo: 'Primeiro lançamento',
      desc: 'Registre seu salário ou uma despesa de hoje.',
      acao: (
        <Link href="/lancamento" className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm font-semibold text-gray-700 hover:bg-gray-50">
          Lançar
        </Link>
      ),
    },
    {
      feito: status.orcamento,
      titulo: 'Orçamento do mês',
      desc: 'Defina um limite para as categorias em que você mais gasta.',
      acao: (
        <Link href="/configuracoes?aba=categorias" className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm font-semibold text-gray-700 hover:bg-gray-50">
          Definir
        </Link>
      ),
    },
    {
      feito: status.metas > 0,
      titulo: 'Uma meta de economia',
      desc: 'Viagem, reserva de emergência, um notebook novo...',
      acao: (
        <Link href="/metas" className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm font-semibold text-gray-700 hover:bg-gray-50">
          Criar meta
        </Link>
      ),
    },
  ];

  const feitos = passos.filter((p) => p.feito).length;

  return (
    <section className="bg-white rounded-2xl shadow-lg p-6">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <h3 className="text-lg font-bold text-gray-900">Bem-vindo ao Contafy 👋</h3>
          <p className="text-sm text-gray-500">Quatro passos rápidos para deixar tudo pronto.</p>
        </div>
        <span className="text-sm font-medium text-gray-600">
          {feitos} de {passos.length} concluídos
        </span>
      </div>
      <div className="mb-5 h-1.5 w-full rounded-full bg-gray-100">
        <div className="h-1.5 rounded-full bg-blue-600 transition-all" style={{ width: `${(feitos / passos.length) * 100}%` }} />
      </div>
      <ol className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {passos.map((p, i) => (
          <li
            key={p.titulo}
            className={`flex items-start gap-3 rounded-xl border p-4 ${p.feito ? 'border-green-200 bg-green-50' : 'border-gray-200'}`}
          >
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                p.feito ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-600'
              }`}
            >
              {p.feito ? '✓' : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-gray-800">{p.titulo}</p>
              <p className="text-sm text-gray-500">{p.desc}</p>
            </div>
            {!p.feito && <div className="shrink-0">{p.acao}</div>}
          </li>
        ))}
      </ol>
    </section>
  );
}
