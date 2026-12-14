import { useMemo, useState } from 'react';
import { Investment } from '@/types';
import { formatCurrency, formatDate } from '@/lib/utils';
import { iconeCategoria } from './InvestmentForm';

interface InvestmentListProps {
  investments: Investment[];
  onEdit: (investment: Investment) => void;
  onDelete: (id: string) => void;
  editingId?: string | null;
}

export default function InvestmentList({ investments, onEdit, onDelete, editingId }: InvestmentListProps) {
  const [filtroTipo, setFiltroTipo] = useState<'todos' | 'aplicacao' | 'resgate'>('todos');
  const [filtroCategoria, setFiltroCategoria] = useState('');
  const [busca, setBusca] = useState('');

  const categorias = useMemo(
    () => Array.from(new Set(investments.map((i) => i.categoria))).sort(),
    [investments]
  );

  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return [...investments]
      .filter((i) => filtroTipo === 'todos' || i.tipo === filtroTipo)
      .filter((i) => !filtroCategoria || i.categoria === filtroCategoria)
      .filter(
        (i) =>
          !termo ||
          i.instituicao.toLowerCase().includes(termo) ||
          i.categoria.toLowerCase().includes(termo) ||
          (i.observacao || '').toLowerCase().includes(termo)
      )
      .sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
  }, [investments, filtroTipo, filtroCategoria, busca]);

  const handleDelete = (id: string) => {
    if (confirm('Tem certeza que deseja excluir esta operação?')) onDelete(id);
  };

  return (
    <div className="bg-white rounded-2xl shadow-lg">
      <div className="flex flex-wrap items-center gap-2 px-5 py-4 border-b border-gray-200">
        <h3 className="text-base font-semibold text-gray-800 mr-2">Operações</h3>
        {[
          { id: 'todos', label: 'Todas' },
          { id: 'aplicacao', label: 'Aplicações' },
          { id: 'resgate', label: 'Resgates' },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setFiltroTipo(f.id as any)}
            className={`px-3 py-1.5 text-sm font-medium rounded-lg border transition-colors ${
              filtroTipo === f.id ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            {f.label}
          </button>
        ))}
        <div className="ml-auto flex flex-wrap gap-2">
          <select
            value={filtroCategoria}
            onChange={(e) => setFiltroCategoria(e.target.value)}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg"
          >
            <option value="">Todos os tipos</option>
            {categorias.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar instituição..."
            className="w-40 px-3 py-1.5 text-sm border border-gray-300 rounded-lg"
          />
        </div>
      </div>

      {investments.length === 0 ? (
        <div className="p-10 text-center">
          <p className="text-3xl mb-2">💼</p>
          <p className="font-medium text-gray-700">Nenhuma operação registrada</p>
          <p className="text-sm text-gray-500 mt-1">Use o formulário ao lado para registrar sua primeira aplicação.</p>
        </div>
      ) : lista.length === 0 ? (
        <p className="p-8 text-center text-sm text-gray-500">Nenhuma operação com esses filtros.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-gray-500 border-b border-gray-200">
                <th className="px-4 py-3 font-semibold">Data</th>
                <th className="px-4 py-3 font-semibold">Investimento</th>
                <th className="px-4 py-3 font-semibold">Operação</th>
                <th className="px-4 py-3 font-semibold text-right">Valor</th>
                <th className="px-4 py-3 font-semibold text-right">Rendimento</th>
                <th className="px-4 py-3 font-semibold"><span className="sr-only">Ações</span></th>
              </tr>
            </thead>
            <tbody>
              {lista.map((i) => {
                const aplicacao = i.tipo === 'aplicacao';
                return (
                  <tr
                    key={i._id}
                    className={`border-b border-gray-100 last:border-0 hover:bg-gray-50 ${editingId === i._id ? 'bg-yellow-50' : ''}`}
                  >
                    <td className="px-4 py-3 whitespace-nowrap text-gray-600">{formatDate(i.data)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-lg">
                          {iconeCategoria(i.categoria)}
                        </span>
                        <div className="min-w-0">
                          <p className="font-medium text-gray-800 whitespace-nowrap">{i.categoria}</p>
                          <p className="truncate text-xs text-gray-500" title={i.observacao}>
                            {i.instituicao}
                            {i.observacao ? ` · ${i.observacao}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          aplicacao ? 'bg-green-50 text-green-700' : 'bg-blue-50 text-blue-700'
                        }`}
                      >
                        {aplicacao ? 'Aplicação' : 'Resgate'}
                      </span>
                    </td>
                    <td className={`px-4 py-3 text-right font-semibold tabular whitespace-nowrap ${aplicacao ? 'text-gray-900' : 'text-blue-700'}`}>
                      {aplicacao ? '' : '- '}
                      {formatCurrency(i.valor)}
                    </td>
                    <td
                      className={`px-4 py-3 text-right tabular whitespace-nowrap ${
                        !i.rentabilidade ? 'text-gray-400' : i.rentabilidade > 0 ? 'text-green-600' : 'text-red-600'
                      }`}
                    >
                      {i.rentabilidade ? `${i.rentabilidade > 0 ? '+' : ''}${formatCurrency(i.rentabilidade)}` : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => onEdit(i)}
                          title="Editar"
                          aria-label="Editar operação"
                          className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-blue-600"
                        >
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15.2 5.2l3.6 3.6M4 20l4.5-1 10.3-10.3a2.5 2.5 0 00-3.5-3.5L5 15.5 4 20z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleDelete(i._id)}
                          title="Excluir"
                          aria-label="Excluir operação"
                          className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-red-600"
                        >
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M10 11v6m4-6v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {lista.length > 0 && (
        <p className="px-4 py-3 text-xs text-gray-500 border-t border-gray-100">
          {lista.length} de {investments.length} operações
        </p>
      )}
    </div>
  );
}
