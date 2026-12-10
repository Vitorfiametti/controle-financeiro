import { useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import Layout from '@/components/Layout/Layout';
import { formatCurrency } from '@/lib/utils';

interface Recorrencia {
  _id: string;
  type: 'receita' | 'despesa';
  amount: number;
  description: string;
  dayOfMonth: number;
  startDate: string;
  active: boolean;
  category?: { name?: string; icon?: string } | null;
  fornecedor?: { name?: string; nome?: string } | null;
  paymentMethod?: { name?: string; nome?: string } | null;
}

export default function Recorrencias() {
  const [lista, setLista] = useState<Recorrencia[]>([]);
  const [loading, setLoading] = useState(true);
  const [editando, setEditando] = useState<string | null>(null);
  const [novoValor, setNovoValor] = useState('');

  const carregar = async () => {
    try {
      const r = await fetch('/api/recurrences');
      if (r.ok) setLista(await r.json());
    } catch {
      toast.error('Erro ao carregar recorrências');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    carregar();
  }, []);

  const atualizar = async (id: string, body: any, msg: string) => {
    const r = await fetch(`/api/recurrences?id=${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (r.ok) {
      toast.success(msg);
      setEditando(null);
      carregar();
    } else {
      toast.error((await r.json()).message || 'Erro ao salvar');
    }
  };

  const encerrar = async (id: string) => {
    if (!confirm('Encerrar esta recorrência? As transações já lançadas continuam no histórico.')) return;
    const r = await fetch(`/api/recurrences?id=${id}`, { method: 'DELETE' });
    if (r.ok) {
      toast.success('Recorrência encerrada');
      carregar();
    } else toast.error('Erro ao encerrar');
  };

  const ativas = lista.filter((r) => r.active);
  const totalReceitas = ativas.filter((r) => r.type === 'receita').reduce((s, r) => s + r.amount, 0);
  const totalDespesas = ativas.filter((r) => r.type === 'despesa').reduce((s, r) => s + r.amount, 0);

  return (
    <Layout>
      <div className="space-y-6">
        {/* Resumo */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 lg:gap-6">
          <div className="bg-white rounded-2xl shadow-lg p-5">
            <p className="text-sm font-medium text-gray-500">Receitas fixas por mês</p>
            <p className="mt-2 text-2xl font-bold text-green-600 tabular">{formatCurrency(totalReceitas)}</p>
          </div>
          <div className="bg-white rounded-2xl shadow-lg p-5">
            <p className="text-sm font-medium text-gray-500">Despesas fixas por mês</p>
            <p className="mt-2 text-2xl font-bold text-red-600 tabular">{formatCurrency(totalDespesas)}</p>
          </div>
          <div className="bg-white rounded-2xl shadow-lg p-5">
            <p className="text-sm font-medium text-gray-500">Sobra fixa por mês</p>
            <p className={`mt-2 text-2xl font-bold tabular ${totalReceitas - totalDespesas < 0 ? 'text-red-600' : 'text-gray-900'}`}>
              {formatCurrency(totalReceitas - totalDespesas)}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-gray-200">
            <div>
              <h3 className="text-base font-semibold text-gray-800">Lançamentos recorrentes</h3>
              <p className="text-xs text-gray-500">São lançados automaticamente todo mês no dia indicado</p>
            </div>
            <Link
              href="/lancamento"
              className="rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              + Novo recorrente
            </Link>
          </div>

          {loading ? (
            <p className="p-6 text-sm text-gray-500">Carregando...</p>
          ) : lista.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-gray-700 font-medium">Nenhum lançamento recorrente ainda</p>
              <p className="text-sm text-gray-500 mt-1">
                Em <strong>Lançamentos</strong>, escolha a repetição <strong>&quot;Todo mês&quot;</strong> para criar um.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-gray-500 border-b border-gray-200">
                    <th className="px-5 py-3 font-semibold">Descrição</th>
                    <th className="px-5 py-3 font-semibold">Categoria</th>
                    <th className="px-5 py-3 font-semibold">Dia</th>
                    <th className="px-5 py-3 font-semibold text-right">Valor</th>
                    <th className="px-5 py-3 font-semibold">Situação</th>
                    <th className="px-5 py-3 font-semibold text-right">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {lista.map((r) => (
                    <tr key={r._id} className={`border-b border-gray-100 last:border-0 ${!r.active ? 'opacity-60' : ''}`}>
                      <td className="px-5 py-3">
                        <p className="font-medium text-gray-800">
                          {r.description || r.fornecedor?.name || r.fornecedor?.nome || 'Sem descrição'}
                        </p>
                        <p className="text-xs text-gray-500">
                          {r.fornecedor?.name || r.fornecedor?.nome} · {r.paymentMethod?.name || r.paymentMethod?.nome}
                        </p>
                      </td>
                      <td className="px-5 py-3 text-gray-700">
                        {r.category?.icon} {r.category?.name || '—'}
                      </td>
                      <td className="px-5 py-3 text-gray-700">Todo dia {r.dayOfMonth}</td>
                      <td className={`px-5 py-3 text-right font-semibold ${r.type === 'receita' ? 'text-green-600' : 'text-red-600'}`}>
                        {editando === r._id ? (
                          <span className="inline-flex items-center gap-2">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              autoFocus
                              value={novoValor}
                              onChange={(e) => setNovoValor(e.target.value)}
                              onKeyDown={(e) => e.key === 'Enter' && atualizar(r._id, { amount: novoValor }, 'Valor atualizado')}
                              className="w-28 px-2 py-1 border-2 border-gray-300 rounded-lg text-gray-800"
                            />
                            <button
                              onClick={() => atualizar(r._id, { amount: novoValor }, 'Valor atualizado')}
                              className="text-xs bg-blue-600 text-white px-2 py-1 rounded-md"
                            >
                              OK
                            </button>
                          </span>
                        ) : (
                          <>
                            {r.type === 'despesa' ? '- ' : '+ '}
                            {formatCurrency(r.amount)}
                          </>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            r.active ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {r.active ? 'Ativa' : 'Pausada'}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-3 text-xs font-medium">
                          <button
                            onClick={() => {
                              setEditando(r._id);
                              setNovoValor(String(r.amount));
                            }}
                            className="text-blue-600 hover:underline"
                          >
                            Alterar valor
                          </button>
                          <button
                            onClick={() =>
                              atualizar(r._id, { active: !r.active }, r.active ? 'Recorrência pausada' : 'Recorrência reativada')
                            }
                            className="text-gray-600 hover:underline"
                          >
                            {r.active ? 'Pausar' : 'Reativar'}
                          </button>
                          <button onClick={() => encerrar(r._id)} className="text-red-600 hover:underline">
                            Encerrar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <p className="text-xs text-gray-500">
          Dica: mudar o valor vale só para os próximos meses. Os meses já lançados ficam como estão (edite-os no Histórico se precisar).
        </p>
      </div>
    </Layout>
  );
}
