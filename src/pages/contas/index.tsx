import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import Layout from '@/components/Layout/Layout';
import { formatCurrency } from '@/lib/utils';
import { fimDeHoje } from '@/lib/utils/recorrencia';

/**
 * Contas a pagar e a receber = lançamentos com data FUTURA
 * (parcelas que ainda vão vencer, contas agendadas, salário que vai cair...).
 * Quando você paga antes, "Pagar hoje" muda a data para hoje.
 */

interface Lancamento {
  _id: string;
  type: 'receita' | 'despesa';
  amount: number;
  date: string;
  description?: string;
  installmentNumber?: number | null;
  installmentTotal?: number | null;
  category?: { name?: string; icon?: string } | string | null;
  fornecedor?: { name?: string; nome?: string } | string | null;
}

const nome = (v: any) => (v && typeof v === 'object' ? v.name || v.nome : '') || '';

function diasAte(data: Date) {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const d = new Date(data);
  d.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - hoje.getTime()) / 86400000);
}

export default function Contas() {
  const [lista, setLista] = useState<Lancamento[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtro, setFiltro] = useState<'todas' | 'despesa' | 'receita'>('todas');
  const [horizonte, setHorizonte] = useState(90);

  const carregar = async () => {
    try {
      const r = await fetch('/api/transactions');
      if (r.ok) {
        const todas: Lancamento[] = await r.json();
        const hoje = fimDeHoje();
        setLista(
          todas
            .filter((t: any) => !t.isInvestmentTransfer && new Date(t.date) > hoje)
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
        );
      }
    } catch {
      toast.error('Erro ao carregar contas');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    carregar();
  }, []);

  const visiveis = useMemo(() => {
    return lista.filter((t) => (filtro === 'todas' || t.type === filtro) && diasAte(new Date(t.date)) <= horizonte);
  }, [lista, filtro, horizonte]);

  // Agrupa por mês ("dezembro de 2026")
  const porMes = useMemo(() => {
    const grupos: { mes: string; itens: Lancamento[] }[] = [];
    visiveis.forEach((t) => {
      const mes = new Date(t.date).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
      const g = grupos.find((x) => x.mes === mes);
      if (g) g.itens.push(t);
      else grupos.push({ mes, itens: [t] });
    });
    return grupos;
  }, [visiveis]);

  const aPagar = visiveis.filter((t) => t.type === 'despesa').reduce((s, t) => s + t.amount, 0);
  const aReceber = visiveis.filter((t) => t.type === 'receita').reduce((s, t) => s + t.amount, 0);
  const proximos7 = visiveis.filter((t) => t.type === 'despesa' && diasAte(new Date(t.date)) <= 7);

  const quitarHoje = async (t: Lancamento) => {
    const hoje = new Date();
    const iso = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
    const r = await fetch(`/api/transactions?id=${t._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: iso }),
    });
    if (r.ok) {
      toast.success(t.type === 'despesa' ? 'Marcada como paga hoje' : 'Marcada como recebida hoje');
      setLista((prev) => prev.filter((x) => x._id !== t._id));
    } else toast.error('Erro ao atualizar');
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 lg:gap-6">
          <div className="bg-white rounded-2xl shadow-lg p-5">
            <p className="text-sm font-medium text-gray-500">A pagar (próximos {horizonte} dias)</p>
            <p className="mt-2 text-2xl font-bold text-red-600 tabular">{formatCurrency(aPagar)}</p>
          </div>
          <div className="bg-white rounded-2xl shadow-lg p-5">
            <p className="text-sm font-medium text-gray-500">A receber (próximos {horizonte} dias)</p>
            <p className="mt-2 text-2xl font-bold text-green-600 tabular">{formatCurrency(aReceber)}</p>
          </div>
          <div className="bg-white rounded-2xl shadow-lg p-5">
            <p className="text-sm font-medium text-gray-500">Vencem nos próximos 7 dias</p>
            <p className="mt-2 text-2xl font-bold text-gray-900 tabular">
              {proximos7.length} {proximos7.length === 1 ? 'conta' : 'contas'}
            </p>
            <p className="text-xs text-gray-500 mt-1">{formatCurrency(proximos7.reduce((s, t) => s + t.amount, 0))}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-lg">
          <div className="flex flex-wrap items-center gap-2 px-5 py-4 border-b border-gray-200">
            {[
              { id: 'todas', label: 'Todas' },
              { id: 'despesa', label: 'A pagar' },
              { id: 'receita', label: 'A receber' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFiltro(f.id as any)}
                className={`px-3 py-1.5 text-sm font-medium rounded-lg border transition-colors ${
                  filtro === f.id ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                {f.label}
              </button>
            ))}
            <select
              value={horizonte}
              onChange={(e) => setHorizonte(Number(e.target.value))}
              className="ml-auto px-3 py-1.5 text-sm border border-gray-300 rounded-lg"
            >
              <option value={30}>Próximos 30 dias</option>
              <option value={90}>Próximos 90 dias</option>
              <option value={365}>Próximos 12 meses</option>
              <option value={3650}>Tudo</option>
            </select>
          </div>

          {loading ? (
            <p className="p-6 text-sm text-gray-500">Carregando...</p>
          ) : porMes.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-gray-700 font-medium">Nada para vencer neste período 🎉</p>
              <p className="text-sm text-gray-500 mt-1">
                Lançamentos com data futura (como parcelas) aparecem aqui automaticamente.
              </p>
            </div>
          ) : (
            porMes.map((g) => (
              <div key={g.mes}>
                <div className="flex items-center justify-between bg-gray-50 px-5 py-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  <span>{g.mes}</span>
                  <span className="tabular">
                    {formatCurrency(
                      g.itens.reduce((s, t) => s + (t.type === 'receita' ? t.amount : -t.amount), 0)
                    )}
                  </span>
                </div>
                {g.itens.map((t) => {
                  const dias = diasAte(new Date(t.date));
                  const cat = typeof t.category === 'object' ? t.category : null;
                  return (
                    <div
                      key={t._id}
                      className="flex flex-wrap items-center gap-3 px-5 py-3 border-b border-gray-100 last:border-0"
                    >
                      <div className="w-14 text-center">
                        <p className="text-lg font-bold text-gray-800 leading-none">{new Date(t.date).getDate()}</p>
                        <p className="text-[11px] uppercase text-gray-500">
                          {new Date(t.date).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}
                        </p>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-gray-800">
                          {t.description || nome(t.fornecedor) || 'Sem descrição'}
                        </p>
                        <p className="text-xs text-gray-500">
                          {cat?.icon} {cat?.name}
                          {nome(t.fornecedor) && ` · ${nome(t.fornecedor)}`}
                          {' · '}
                          <span className={dias <= 3 ? 'text-red-600 font-semibold' : ''}>
                            {dias === 1 ? 'amanhã' : `em ${dias} dias`}
                          </span>
                        </p>
                      </div>
                      <p className={`font-semibold tabular ${t.type === 'receita' ? 'text-green-600' : 'text-red-600'}`}>
                        {t.type === 'despesa' ? '- ' : '+ '}
                        {formatCurrency(t.amount)}
                      </p>
                      <button
                        onClick={() => quitarHoje(t)}
                        className="text-xs font-medium rounded-lg border border-gray-200 px-2.5 py-1.5 text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                      >
                        {t.type === 'despesa' ? 'Paguei hoje' : 'Recebi hoje'}
                      </button>
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </div>
    </Layout>
  );
}
