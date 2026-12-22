import { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import Layout from '@/components/Layout/Layout';
import { toast } from 'react-hot-toast';
import Head from 'next/head';
import { gerarCSV, interpretarCSV, LinhaCSV } from '@/lib/utils/csv';
import { formatCurrency } from '@/lib/utils';

interface Tag {
  text?: string;
  name?: string;
  color: string;
}

interface Transaction {
  _id: string;
  fornecedor: {
    _id: string;
    name?: string;
    nome?: string;
  };
  paymentMethod: {
    _id: string;
    name: string;
  };
  category: {
    _id: string;
    name: string;
    type: string;
    icon: string;
  };
  type: 'receita' | 'despesa';
  amount: number;
  date: string;
  description: string;
  tags?: Tag[];
  isInvestmentTransfer?: boolean;
  observacao?: string;
}

export default function Historico() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  // Filtros
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterTag, setFilterTag] = useState('');
  const [busca, setBusca] = useState('');
  const [ordem, setOrdem] = useState<'recentes' | 'antigos' | 'maior' | 'menor'>('recentes');
  const [pagina, setPagina] = useState(1);
  const POR_PAGINA = 25;

  useEffect(() => {
    if (status === 'loading') return;
    if (!session) {
      router.push('/auth/signin');
      return;
    }
    loadTransactions();
  }, [session, status]);

  const loadTransactions = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/transactions');
      if (res.ok) {
        const data = await res.json();
        setTransactions(data);
      } else {
        toast.error('❌ Erro ao carregar transações');
      }
    } catch (error) {
      console.error('❌ Erro:', error);
      toast.error('❌ Erro ao carregar transações');
    } finally {
      setLoading(false);
    }
  };

  // ===== Exportar / importar CSV =====
  const inputArquivo = useRef<HTMLInputElement>(null);
  const [importando, setImportando] = useState(false);

  const exportarCSV = () => {
    const nomeDe = (v: any) => (v && typeof v === 'object' ? v.name || v.nome : '') || '';
    const linhas: LinhaCSV[] = filteredTransactions.map((t) => {
      const d = new Date(t.date);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      return {
        data: iso,
        tipo: t.type,
        valor: t.amount,
        descricao: t.description || '',
        categoria: nomeDe(t.category),
        fornecedor: nomeDe(t.fornecedor),
        formaPagamento: nomeDe(t.paymentMethod),
      };
    });
    if (linhas.length === 0) {
      toast.error('Nada para exportar com os filtros atuais');
      return;
    }
    const blob = new Blob([gerarCSV(linhas)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `contafy-lancamentos-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`${linhas.length} lançamentos exportados`);
  };

  const importarCSV = async (arquivo: File) => {
    const texto = await arquivo.text();
    const { linhas, erros } = interpretarCSV(texto);

    if (linhas.length === 0) {
      toast.error(erros[0] || 'Nenhuma linha válida no arquivo');
      return;
    }

    const aviso = erros.length
      ? `\n\n${erros.length} linha(s) com problema serão ignoradas:\n${erros.slice(0, 5).join('\n')}${erros.length > 5 ? '\n...' : ''}`
      : '';
    if (!confirm(`Importar ${linhas.length} lançamento(s)?${aviso}`)) return;

    setImportando(true);
    try {
      const res = await fetch('/api/transactions/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ linhas }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      const c = json.criados;
      const extras = c.categorias + c.fornecedores + c.formas;
      toast.success(
        `${json.importadas} lançamentos importados${extras ? ` (criados: ${c.categorias} categorias, ${c.fornecedores} fornecedores, ${c.formas} formas de pagamento)` : ''}`
      );
      loadTransactions();
    } catch (e: any) {
      toast.error(e.message || 'Erro ao importar');
    } finally {
      setImportando(false);
      if (inputArquivo.current) inputArquivo.current.value = '';
    }
  };

  // Obter todas as tags únicas
  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    transactions.forEach(t => {
      if (t.tags && t.tags.length > 0) {
        t.tags.forEach(tag => {
          const tagText = tag.text || tag.name || '';
          if (tagText) tagSet.add(tagText.toLowerCase());
        });
      }
    });
    return Array.from(tagSet).sort();
  }, [transactions]);

  // Filtrar transações
  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      // Excluir transações automáticas de investimento
      if (t.isInvestmentTransfer || (t.observacao && t.observacao.includes('[AUTO]'))) {
        return false;
      }

      // Filtro de tipo
      if (filterType && t.type !== filterType) return false;

      // Filtro de categoria
      if (filterCategory && t.category?.name !== filterCategory) return false;

      // Filtro de tag
      if (filterTag) {
        const hasTags = t.tags && t.tags.length > 0;
        if (!hasTags) return false;
        
        const hasMatchingTag = t.tags!.some(tag => {
          const tagText = (tag.text || tag.name || '').toLowerCase();
          return tagText === filterTag.toLowerCase();
        });
        
        if (!hasMatchingTag) return false;
      }

      // Busca por texto (descrição, fornecedor, categoria ou forma de pagamento)
      if (busca.trim()) {
        const termo = busca.trim().toLowerCase();
        const alvo = [
          t.description,
          t.fornecedor?.name,
          t.fornecedor?.nome,
          t.category?.name,
          t.paymentMethod?.name,
          (t as any).account?.name,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!alvo.includes(termo)) return false;
      }

      // Filtro de data
      // (início às 00:00 e fim às 23:59 do dia, no horário local: antes o último dia ficava de fora)
      const transactionDate = new Date(t.date);
      if (dataInicio && transactionDate < new Date(dataInicio + 'T00:00:00')) return false;
      if (dataFim && transactionDate > new Date(dataFim + 'T23:59:59.999')) return false;

      return true;
    });
  }, [transactions, dataInicio, dataFim, filterType, filterCategory, filterTag, busca]);

  // Ordenação e paginação
  const ordenadas = useMemo(() => {
    const lista = [...filteredTransactions];
    lista.sort((a, b) => {
      if (ordem === 'maior') return b.amount - a.amount;
      if (ordem === 'menor') return a.amount - b.amount;
      const diff = new Date(a.date).getTime() - new Date(b.date).getTime();
      return ordem === 'antigos' ? diff : -diff;
    });
    return lista;
  }, [filteredTransactions, ordem]);

  const totalPaginas = Math.max(1, Math.ceil(ordenadas.length / POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const visiveis = ordenadas.slice((paginaAtual - 1) * POR_PAGINA, paginaAtual * POR_PAGINA);

  // Volta para a página 1 sempre que um filtro muda
  useEffect(() => {
    setPagina(1);
  }, [dataInicio, dataFim, filterType, filterCategory, filterTag, busca, ordem]);

  // Atalhos de período
  const isoLocal = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const aplicarPeriodo = (tipo: 'mes' | 'mesPassado' | '3meses' | 'ano' | 'tudo') => {
    const h = new Date();
    if (tipo === 'tudo') {
      setDataInicio('');
      setDataFim('');
    } else if (tipo === 'mes') {
      setDataInicio(isoLocal(new Date(h.getFullYear(), h.getMonth(), 1)));
      setDataFim(isoLocal(new Date(h.getFullYear(), h.getMonth() + 1, 0)));
    } else if (tipo === 'mesPassado') {
      setDataInicio(isoLocal(new Date(h.getFullYear(), h.getMonth() - 1, 1)));
      setDataFim(isoLocal(new Date(h.getFullYear(), h.getMonth(), 0)));
    } else if (tipo === '3meses') {
      setDataInicio(isoLocal(new Date(h.getFullYear(), h.getMonth() - 2, 1)));
      setDataFim(isoLocal(new Date(h.getFullYear(), h.getMonth() + 1, 0)));
    } else {
      setDataInicio(isoLocal(new Date(h.getFullYear(), 0, 1)));
      setDataFim(isoLocal(new Date(h.getFullYear(), 11, 31)));
    }
  };

  // Obter categorias únicas
  const categories = useMemo(() => {
    const cats = transactions
      .filter(t => t.category?.name)
      .map(t => t.category.name);
    return Array.from(new Set(cats)).sort();
  }, [transactions]);

  const handleDelete = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir esta transação?')) {
      return;
    }

    try {
      const res = await fetch(`/api/transactions?id=${id}`, {
        method: 'DELETE'
      });

      if (res.ok) {
        toast.success('✅ Transação excluída!');
        loadTransactions();
      } else {
        toast.error('❌ Erro ao excluir');
      }
    } catch (error) {
      console.error('❌ Erro:', error);
      toast.error('❌ Erro ao excluir');
    }
  };

  const handleEdit = (transaction: Transaction) => {
    // Redirecionar para página de lançamento com ID da transação
    router.push(`/lancamento?edit=${transaction._id}`);
  };

  const clearFilters = () => {
    setDataInicio('');
    setDataFim('');
    setFilterType('');
    setFilterCategory('');
    setFilterTag('');
    setBusca('');
  };

  const filtrosAtivos = [dataInicio, dataFim, filterType, filterCategory, filterTag, busca].filter(Boolean).length;

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR');
  };

  const totalReceitas = filteredTransactions
    .filter(t => t.type === 'receita')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalDespesas = filteredTransactions
    .filter(t => t.type === 'despesa')
    .reduce((sum, t) => sum + t.amount, 0);

  const saldo = totalReceitas - totalDespesas;

  if (loading) {
    return (
      <Layout>
        <div className="flex justify-center items-center h-64">
          <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-gray-200 border-t-blue-600"></div>
        </div>
      </Layout>
    );
  }

  const inputCls = 'px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white';
  const nomeFornecedor = (t: Transaction) => t.fornecedor?.name || t.fornecedor?.nome || '';

  return (
    <>
      <Head>
        <title>Histórico · Contafy</title>
      </Head>

      <Layout>
        <div className="space-y-6">
          {/* Resumo do que está filtrado */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 lg:gap-6">
            <div className="bg-white rounded-2xl shadow-lg p-5">
              <p className="text-sm font-medium text-gray-500">Receitas</p>
              <p className="mt-2 text-2xl font-bold text-green-600 tabular">{formatCurrency(totalReceitas)}</p>
            </div>
            <div className="bg-white rounded-2xl shadow-lg p-5">
              <p className="text-sm font-medium text-gray-500">Despesas</p>
              <p className="mt-2 text-2xl font-bold text-red-600 tabular">{formatCurrency(totalDespesas)}</p>
            </div>
            <div className="bg-white rounded-2xl shadow-lg p-5">
              <p className="text-sm font-medium text-gray-500">Resultado</p>
              <p className={`mt-2 text-2xl font-bold tabular ${saldo < 0 ? 'text-red-600' : 'text-gray-900'}`}>
                {formatCurrency(saldo)}
              </p>
            </div>
            <div className="bg-white rounded-2xl shadow-lg p-5">
              <p className="text-sm font-medium text-gray-500">Lançamentos</p>
              <p className="mt-2 text-2xl font-bold text-gray-900 tabular">{filteredTransactions.length}</p>
              <p className="mt-1 text-xs text-gray-500">{filtrosAtivos ? 'com os filtros aplicados' : 'todos os registros'}</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-lg">
            {/* Barra de filtros */}
            <div className="space-y-3 px-5 py-4 border-b border-gray-200">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[220px]">
                  <svg
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z" />
                  </svg>
                  <input
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="Buscar por descrição, fornecedor, categoria..."
                    className={`${inputCls} w-full pl-9`}
                  />
                </div>
                <button
                  onClick={exportarCSV}
                  className="px-3 py-2 text-sm font-medium rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50"
                  title="Baixa os lançamentos filtrados em CSV (abre no Excel)"
                >
                  ⬇️ Exportar
                </button>
                <button
                  onClick={() => inputArquivo.current?.click()}
                  disabled={importando}
                  className="px-3 py-2 text-sm font-medium rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                  title="Colunas: Data; Tipo; Valor; Descrição; Categoria; Fornecedor; Forma de pagamento"
                >
                  {importando ? 'Importando...' : '⬆️ Importar'}
                </button>
                <input
                  ref={inputArquivo}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && importarCSV(e.target.files[0])}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'tudo', label: 'Tudo' },
                  { id: 'mes', label: 'Este mês' },
                  { id: 'mesPassado', label: 'Mês passado' },
                  { id: '3meses', label: '3 meses' },
                  { id: 'ano', label: 'Este ano' },
                ].map((p) => (
                  <button
                    key={p.id}
                    onClick={() => aplicarPeriodo(p.id as any)}
                    className="px-3 py-1.5 text-xs font-medium rounded-full border border-gray-200 text-gray-600 hover:bg-gray-50"
                  >
                    {p.label}
                  </button>
                ))}
                <input type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} className={inputCls} aria-label="Data início" />
                <span className="text-xs text-gray-400">até</span>
                <input type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} className={inputCls} aria-label="Data fim" />

                <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className={inputCls}>
                  <option value="">Receitas e despesas</option>
                  <option value="receita">Só receitas</option>
                  <option value="despesa">Só despesas</option>
                </select>
                <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className={inputCls}>
                  <option value="">Todas as categorias</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                {allTags.length > 0 && (
                  <select value={filterTag} onChange={(e) => setFilterTag(e.target.value)} className={inputCls}>
                    <option value="">Todas as tags</option>
                    {allTags.map((tag) => (
                      <option key={tag} value={tag}>
                        #{tag}
                      </option>
                    ))}
                  </select>
                )}
                <select value={ordem} onChange={(e) => setOrdem(e.target.value as any)} className={inputCls} aria-label="Ordenar">
                  <option value="recentes">Mais recentes</option>
                  <option value="antigos">Mais antigos</option>
                  <option value="maior">Maior valor</option>
                  <option value="menor">Menor valor</option>
                </select>
                {filtrosAtivos > 0 && (
                  <button onClick={clearFilters} className="text-sm font-medium text-blue-600 hover:underline ml-1">
                    Limpar filtros ({filtrosAtivos})
                  </button>
                )}
              </div>
            </div>

            {/* Tabela */}
            {filteredTransactions.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-3xl mb-2">🔎</p>
                <p className="font-medium text-gray-700">
                  {transactions.length === 0 ? 'Nenhum lançamento ainda' : 'Nada encontrado com esses filtros'}
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  {transactions.length === 0 ? (
                    <>
                      Comece em <strong>Lançamentos</strong> ou importe um CSV.
                    </>
                  ) : (
                    <button onClick={clearFilters} className="text-blue-600 hover:underline">
                      Limpar filtros
                    </button>
                  )}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-wide text-gray-500 border-b border-gray-200">
                      <th className="px-4 py-3 font-semibold">Data</th>
                      <th className="px-4 py-3 font-semibold">Descrição</th>
                      <th className="px-4 py-3 font-semibold">Categoria</th>
                      <th className="px-4 py-3 font-semibold hidden lg:table-cell">Pagamento</th>
                      <th className="px-4 py-3 font-semibold text-right">Valor</th>
                      <th className="px-4 py-3">
                        <span className="sr-only">Ações</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visiveis.map((t) => {
                      const futura = new Date(t.date) > new Date();
                      return (
                        <tr key={t._id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                          <td className="px-4 py-3 whitespace-nowrap text-gray-600">
                            {formatDate(t.date)}
                            {futura && (
                              <span className="ml-2 rounded-full bg-yellow-50 px-2 py-0.5 text-[11px] font-semibold text-yellow-700">
                                futuro
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 max-w-[340px]">
                            <p className="truncate font-medium text-gray-800">
                              {nomeFornecedor(t) || t.description || 'Sem descrição'}
                            </p>
                            {(t.description && nomeFornecedor(t)) || (t.tags && t.tags.length > 0) ? (
                              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                {t.description && nomeFornecedor(t) && (
                                  <span className="truncate text-xs text-gray-500 max-w-[240px]" title={t.description}>
                                    {t.description}
                                  </span>
                                )}
                                {t.tags?.map((tag, i) => (
                                  <span
                                    key={i}
                                    className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-white"
                                    style={{ backgroundColor: tag.color }}
                                  >
                                    #{tag.text || tag.name}
                                  </span>
                                ))}
                              </div>
                            ) : null}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-gray-700">
                            {t.category?.icon} {t.category?.name || '—'}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-gray-600 hidden lg:table-cell">
                            {t.paymentMethod?.name || '—'}
                            {(t as any).account?.name && (
                              <span className="block text-xs text-gray-400">{(t as any).account.name}</span>
                            )}
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-semibold tabular whitespace-nowrap ${
                              t.type === 'receita' ? 'text-green-600' : 'text-red-600'
                            }`}
                          >
                            {t.type === 'receita' ? '+ ' : '- '}
                            {formatCurrency(t.amount)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex justify-end gap-1">
                              <button
                                onClick={() => handleEdit(t)}
                                title="Editar"
                                aria-label="Editar lançamento"
                                className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-blue-600"
                              >
                                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.2 5.2l3.6 3.6M4 20l4.5-1 10.3-10.3a2.5 2.5 0 00-3.5-3.5L5 15.5 4 20z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => handleDelete(t._id)}
                                title="Excluir"
                                aria-label="Excluir lançamento"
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

            {/* Paginação */}
            {filteredTransactions.length > 0 && (
              <div className="flex flex-wrap items-center gap-3 px-5 py-3 border-t border-gray-100 text-sm">
                <span className="text-gray-500">
                  Mostrando {(paginaAtual - 1) * POR_PAGINA + 1}–{Math.min(paginaAtual * POR_PAGINA, ordenadas.length)} de{' '}
                  {ordenadas.length}
                </span>
                {totalPaginas > 1 && (
                  <div className="ml-auto flex items-center gap-1">
                    <button
                      onClick={() => setPagina(paginaAtual - 1)}
                      disabled={paginaAtual === 1}
                      className="rounded-lg border border-gray-200 px-3 py-1.5 text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                    >
                      ← Anterior
                    </button>
                    <span className="px-3 text-gray-600 tabular">
                      {paginaAtual} / {totalPaginas}
                    </span>
                    <button
                      onClick={() => setPagina(paginaAtual + 1)}
                      disabled={paginaAtual === totalPaginas}
                      className="rounded-lg border border-gray-200 px-3 py-1.5 text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                    >
                      Próxima →
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </Layout>
    </>
  );
}
