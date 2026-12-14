import { useState, useMemo } from 'react';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout/Layout';
import InvestmentForm from '@/components/Investment/InvestmentForm';
import InvestmentList from '@/components/Investment/InvestmentList';
import { iconeCategoria } from '@/components/Investment/InvestmentForm';
import Alert from '@/components/Common/Alert';
import { useInvestments } from '@/hooks';
import { formatCurrency } from '@/lib/utils';

export default function Investimentos() {
  const router = useRouter();
  const { investments, createInvestment, updateInvestment, deleteInvestment, loading } = useInvestments();
  const [alert, setAlert] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [editingInvestment, setEditingInvestment] = useState<any>(null);

  // Calcular totais
  const totals = useMemo(() => {
    const aplicacoes = investments
      .filter(i => i.tipo === 'aplicacao')
      .reduce((sum, i) => sum + i.valor, 0);
    
    const resgates = investments
      .filter(i => i.tipo === 'resgate')
      .reduce((sum, i) => sum + i.valor, 0);
    
    const rentabilidadeTotal = investments
      .reduce((sum, i) => sum + (i.rentabilidade || 0), 0);
    
    const totalInvestido = aplicacoes - resgates;
    const patrimonioInvestido = totalInvestido + rentabilidadeTotal;
    // Rentabilidade em % sobre o que foi aplicado (ex.: aplicou 10.000, rendeu 800 = 8%)
    const rentabilidadePct = aplicacoes > 0 ? (rentabilidadeTotal / aplicacoes) * 100 : 0;

    return {
      aplicacoes,
      resgates,
      totalInvestido,
      rentabilidadeTotal,
      patrimonioInvestido,
      rentabilidadePct,
    };
  }, [investments]);

  // Quanto há hoje em cada tipo e em cada instituição
  // (aplicações - resgates + rendimentos)
  const agrupar = (chave: 'categoria' | 'instituicao') => {
    const mapa: Record<string, number> = {};
    investments.forEach((i) => {
      const k = i[chave] || 'Outro';
      const sinal = i.tipo === 'aplicacao' ? 1 : -1;
      mapa[k] = (mapa[k] || 0) + sinal * i.valor + (i.rentabilidade || 0);
    });
    const itens = Object.entries(mapa)
      .map(([nome, valor]) => ({ nome, valor }))
      .filter((x) => Math.abs(x.valor) >= 0.01)
      .sort((a, b) => b.valor - a.valor);
    const total = itens.reduce((s, x) => s + Math.max(x.valor, 0), 0);
    return itens.map((x) => ({ ...x, pct: total > 0 ? (Math.max(x.valor, 0) / total) * 100 : 0 }));
  };
  const porCategoria = useMemo(() => agrupar('categoria'), [investments]);
  const porInstituicao = useMemo(() => agrupar('instituicao'), [investments]);
  const instituicoes = useMemo(
    () => Array.from(new Set(investments.map((i) => i.instituicao).filter(Boolean))).sort(),
    [investments]
  );

  const handleSubmit = async (data: any) => {
    try {
      if (editingInvestment) {
        await updateInvestment(editingInvestment._id, data);
        setAlert({ type: 'success', message: '✅ Investimento atualizado com sucesso!' });
        setEditingInvestment(null);
      } else {
        await createInvestment(data);
        setAlert({ type: 'success', message: '✅ Investimento salvo com sucesso!' });
      }
    } catch (error: any) {
      setAlert({ type: 'error', message: `❌ ${error.message || 'Erro ao salvar investimento'}` });
      throw error;
    }
  };

  const handleEdit = (investment: any) => {
    setEditingInvestment(investment);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteInvestment(id);
      setAlert({ type: 'success', message: '✅ Investimento excluído com sucesso!' });
    } catch (error: any) {
      setAlert({ type: 'error', message: `❌ ${error.message || 'Erro ao excluir investimento'}` });
    }
  };

  const handleCancelEdit = () => {
    setEditingInvestment(null);
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex justify-center items-center h-64">
          <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-gray-200 border-t-blue-600"></div>
        </div>
      </Layout>
    );
  }

  const cores = ['bg-blue-600', 'bg-purple-500', 'bg-yellow-500', 'bg-green-500', 'bg-pink-500', 'bg-orange-500', 'bg-gray-500'];

  return (
    <Layout>
      {alert && <Alert type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      <div className="space-y-6">
        {/* Indicadores */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 lg:gap-6">
          <div className="bg-white rounded-2xl shadow-lg p-5">
            <p className="text-sm font-medium text-gray-500">Patrimônio investido</p>
            <p className="mt-2 text-2xl font-bold text-gray-900 tabular">{formatCurrency(totals.patrimonioInvestido)}</p>
            <p className="mt-1 text-xs text-gray-500">Saldo aplicado + rendimentos</p>
          </div>
          <div className="bg-white rounded-2xl shadow-lg p-5">
            <p className="text-sm font-medium text-gray-500">Saldo aplicado</p>
            <p className="mt-2 text-2xl font-bold text-gray-900 tabular">{formatCurrency(totals.totalInvestido)}</p>
            <p className="mt-1 text-xs text-gray-500">
              {formatCurrency(totals.aplicacoes)} aplicados · {formatCurrency(totals.resgates)} resgatados
            </p>
          </div>
          <div className="bg-white rounded-2xl shadow-lg p-5">
            <p className="text-sm font-medium text-gray-500">Rendimentos</p>
            <p className={`mt-2 text-2xl font-bold tabular ${totals.rentabilidadeTotal >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {totals.rentabilidadeTotal > 0 ? '+' : ''}
              {formatCurrency(totals.rentabilidadeTotal)}
            </p>
            <p className="mt-1 text-xs text-gray-500">Soma informada nas operações</p>
          </div>
          <div className="bg-white rounded-2xl shadow-lg p-5">
            <p className="text-sm font-medium text-gray-500">Rentabilidade</p>
            <p className={`mt-2 text-2xl font-bold tabular ${totals.rentabilidadePct >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {totals.rentabilidadePct.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%
            </p>
            <p className="mt-1 text-xs text-gray-500">Rendimentos ÷ total aplicado</p>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          {/* Formulário fixo na lateral */}
          <div className="xl:sticky xl:top-24">
            <InvestmentForm
              onSubmit={handleSubmit}
              editingInvestment={editingInvestment}
              onCancelEdit={handleCancelEdit}
              instituicoesSugeridas={instituicoes}
            />
          </div>

          <div className="xl:col-span-2 space-y-6">
            {/* Carteira */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl shadow-lg p-5">
                <h3 className="text-base font-semibold text-gray-800 mb-4">Carteira por tipo</h3>
                {porCategoria.length === 0 ? (
                  <p className="text-sm text-gray-500">Sem investimentos ainda.</p>
                ) : (
                  <>
                    {/* Barra empilhada com a divisão da carteira */}
                    <div className="flex h-3 w-full overflow-hidden rounded-full bg-gray-100 mb-4">
                      {porCategoria.map((c, idx) => (
                        <div
                          key={c.nome}
                          className={cores[idx % cores.length]}
                          style={{ width: `${c.pct}%` }}
                          title={`${c.nome}: ${c.pct.toFixed(1)}%`}
                        />
                      ))}
                    </div>
                    <ul className="space-y-2.5">
                      {porCategoria.map((c, idx) => (
                        <li key={c.nome} className="flex items-center gap-3 text-sm">
                          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${cores[idx % cores.length]}`} />
                          <span className="text-gray-700">
                            {iconeCategoria(c.nome)} {c.nome}
                          </span>
                          <span className="ml-auto font-semibold text-gray-800 tabular">{formatCurrency(c.valor)}</span>
                          <span className="w-12 text-right text-xs text-gray-500 tabular">{c.pct.toFixed(0)}%</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>

              <div className="bg-white rounded-2xl shadow-lg p-5">
                <h3 className="text-base font-semibold text-gray-800 mb-4">Por instituição</h3>
                {porInstituicao.length === 0 ? (
                  <p className="text-sm text-gray-500">Sem investimentos ainda.</p>
                ) : (
                  <ul className="space-y-3">
                    {porInstituicao.map((c) => (
                      <li key={c.nome}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-gray-700">🏦 {c.nome}</span>
                          <span className="font-semibold text-gray-800 tabular">{formatCurrency(c.valor)}</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-gray-100 overflow-hidden">
                          <div className="h-full rounded-full bg-blue-600" style={{ width: `${c.pct}%` }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <InvestmentList
              investments={investments}
              onEdit={handleEdit}
              onDelete={handleDelete}
              editingId={editingInvestment?._id}
            />
          </div>
        </div>
      </div>
    </Layout>
  );
}
