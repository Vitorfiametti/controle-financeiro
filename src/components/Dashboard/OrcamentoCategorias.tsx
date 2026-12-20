import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { formatCurrency } from '@/lib/utils';

interface CategoriaOrcamento {
  _id: string;
  name: string;
  type: 'receita' | 'despesa';
  icon?: string;
  budget?: number | null;
}

interface TransacaoLike {
  type: 'receita' | 'despesa';
  amount: number;
  date: Date | string;
  isInvestmentTransfer?: boolean;
  // Pode vir como ID (string) ou como objeto populado pela API
  category?: any;
}

interface Props {
  transactions: TransacaoLike[];
}

// Pega o ID da categoria, venha ela como string ou como objeto
function getCategoryId(category: any): string | null {
  if (!category) return null;
  if (typeof category === 'string') return category;
  return category._id ? String(category._id) : null;
}

function corDaBarra(percentual: number) {
  if (percentual > 100) return 'bg-red-500';
  if (percentual >= 100) return 'bg-orange-500';
  if (percentual >= 80) return 'bg-yellow-500';
  return 'bg-green-500';
}

export default function OrcamentoCategorias({ transactions }: Props) {
  const [categorias, setCategorias] = useState<CategoriaOrcamento[]>([]);
  const [loading, setLoading] = useState(true);
  const [editando, setEditando] = useState<string | null>(null);
  const [valorEditado, setValorEditado] = useState('');

  useEffect(() => {
    fetch('/api/categories')
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setCategorias(data.filter((c: CategoriaOrcamento) => c.type === 'despesa')))
      .catch(() => toast.error('Erro ao carregar categorias'))
      .finally(() => setLoading(false));
  }, []);

  // Soma dos gastos do MÊS ATUAL por categoria (o orçamento é mensal)
  const gastosPorCategoria = useMemo(() => {
    const hoje = new Date();
    const mes = hoje.getMonth();
    const ano = hoje.getFullYear();
    const mapa: Record<string, number> = {};

    transactions.forEach((t) => {
      if (t.type !== 'despesa' || t.isInvestmentTransfer) return;
      const d = new Date(t.date);
      if (d.getMonth() !== mes || d.getFullYear() !== ano) return;
      const id = getCategoryId(t.category);
      if (!id) return;
      mapa[id] = (mapa[id] || 0) + Number(t.amount || 0);
    });

    return mapa;
  }, [transactions]);

  const salvarOrcamento = async (id: string) => {
    const texto = valorEditado.trim().replace(',', '.');
    const budget = texto === '' ? null : Number(texto);

    if (budget !== null && (Number.isNaN(budget) || budget < 0)) {
      toast.error('Digite um valor válido');
      return;
    }

    try {
      const resp = await fetch(`/api/categories?id=${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ budget }),
      });
      if (!resp.ok) throw new Error();
      setCategorias((prev) => prev.map((c) => (c._id === id ? { ...c, budget } : c)));
      setEditando(null);
      toast.success(budget === null ? 'Limite removido' : 'Orçamento salvo');
    } catch {
      toast.error('Erro ao salvar orçamento');
    }
  };

  // Categorias com limite primeiro, ordenadas pela % usada
  const lista = useMemo(() => {
    return [...categorias].sort((a, b) => {
      const pa = a.budget ? (gastosPorCategoria[a._id] || 0) / a.budget : -1;
      const pb = b.budget ? (gastosPorCategoria[b._id] || 0) / b.budget : -1;
      return pb - pa;
    });
  }, [categorias, gastosPorCategoria]);

  const comLimite = categorias.filter((c) => c.budget);
  const totalOrcado = comLimite.reduce((s, c) => s + (c.budget || 0), 0);
  const totalGasto = comLimite.reduce((s, c) => s + (gastosPorCategoria[c._id] || 0), 0);

  if (loading) return null;

  return (
    <div className="bg-white rounded-2xl shadow-lg p-6">
      <h3 className="text-base font-semibold text-gray-800 mb-1 flex items-center justify-start gap-2">
        <span>🎯</span>
        <span>Orçamento do Mês</span>
      </h3>
      <p className="text-center text-sm text-gray-500 mb-4">
        {comLimite.length > 0
          ? `${formatCurrency(totalGasto)} gastos de ${formatCurrency(totalOrcado)} planejados`
          : 'Defina um limite mensal para suas categorias de despesa'}
      </p>

      {lista.length === 0 ? (
        <p className="text-center text-gray-500">
          Nenhuma categoria de despesa cadastrada. Crie uma em Configurações.
        </p>
      ) : (
        <div className="space-y-4">
          {lista.map((cat) => {
            const gasto = gastosPorCategoria[cat._id] || 0;
            const limite = cat.budget || 0;
            const percentual = limite > 0 ? (gasto / limite) * 100 : 0;

            return (
              <div key={cat._id}>
                <div className="flex justify-between items-center mb-1 gap-2 flex-wrap">
                  <span className="font-semibold text-gray-700">
                    {cat.icon} {cat.name}
                  </span>

                  {editando === cat._id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        autoFocus
                        value={valorEditado}
                        onChange={(e) => setValorEditado(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && salvarOrcamento(cat._id)}
                        placeholder="Sem limite"
                        className="w-28 px-2 py-1 border-2 border-gray-300 rounded-lg text-sm"
                      />
                      <button
                        onClick={() => salvarOrcamento(cat._id)}
                        className="text-sm bg-blue-600 text-white px-3 py-1 rounded-lg hover:bg-blue-700"
                      >
                        Salvar
                      </button>
                      <button
                        onClick={() => setEditando(null)}
                        className="text-sm text-gray-500 hover:underline"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        setEditando(cat._id);
                        setValorEditado(cat.budget ? String(cat.budget) : '');
                      }}
                      className="text-sm text-gray-600 hover:text-blue-600"
                      title="Editar limite"
                    >
                      {limite > 0
                        ? `${formatCurrency(gasto)} / ${formatCurrency(limite)} ✏️`
                        : `${formatCurrency(gasto)} · definir limite ✏️`}
                    </button>
                  )}
                </div>

                {limite > 0 && (
                  <>
                    <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                      <div
                        className={`h-3 rounded-full transition-all ${corDaBarra(percentual)}`}
                        style={{ width: `${Math.min(percentual, 100)}%` }}
                      />
                    </div>
                    <p
                      className={`text-xs mt-1 ${
                        gasto > limite ? 'text-red-600 font-semibold' : percentual >= 80 ? 'text-yellow-600' : 'text-gray-500'
                      }`}
                    >
                      {gasto > limite
                        ? `⚠️ Limite estourado em ${formatCurrency(gasto - limite)}`
                        : percentual >= 100
                        ? 'Limite atingido: 100% usado'
                        : percentual >= 80
                        ? `Atenção: ${percentual.toFixed(0)}% usado, restam ${formatCurrency(limite - gasto)}`
                        : `${percentual.toFixed(0)}% usado, restam ${formatCurrency(limite - gasto)}`}
                    </p>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
