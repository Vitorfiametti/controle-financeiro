import { useState, useEffect, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { formatCurrency } from '@/lib/utils';
import { usePrivacy } from '@/context/PrivacyContext';
import Layout from '@/components/Layout/Layout';
import { toast } from 'react-hot-toast';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';

interface Fornecedor {
  _id: string;
  name: string;
}

interface PaymentMethod {
  _id: string;
  name: string;
}

interface Category {
  _id: string;
  name: string;
  type: 'receita' | 'despesa';
  icon?: string;
}

/** Data de hoje (+/- dias) no formato do input: AAAA-MM-DD, no fuso do usuário */
function dataRelativa(dias: number) {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const brl = (v: number) => formatCurrency(v);

export default function Lancamento() {
  usePrivacy(); // re-renderiza quando o modo privado muda
  const { data: session, status } = useSession();
  const router = useRouter();
  const { edit } = router.query; // Pegar ID da transação para editar
  const hasLoadedTransaction = useRef(false); // Ref para controlar carregamento único

  // Dados dos dropdowns
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  // Modais
  const [showFornecedorModal, setShowFornecedorModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);

  // Estado de edição
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState('');

  // Dados da transação
  const [fornecedorId, setFornecedorId] = useState('');
  const [paymentMethodId, setPaymentMethodId] = useState('');
  // Conta ou cartão (opcional). Lembra a última usada neste navegador.
  const [contas, setContas] = useState<{ _id: string; name: string; type: string; archived?: boolean }[]>([]);
  const [accountId, setAccountId] = useState('');
  const [tipoLancamento, setTipoLancamento] = useState<'receita' | 'despesa'>('despesa');
  const [categoryId, setCategoryId] = useState('');
  const [valor, setValor] = useState('');
  const [data, setData] = useState(() => dataRelativa(0));
  const [observacoes, setObservacoes] = useState('');
  const [tags, setTags] = useState<Array<{ text: string; color: string }>>([]);
  const [tagInput, setTagInput] = useState('');
  const [tagColor, setTagColor] = useState('#3b82f6'); // Azul padrão

  // Repetição: única, parcelada ou recorrente (só ao criar)
  const [repeticao, setRepeticao] = useState<'unica' | 'parcelada' | 'recorrente'>('unica');
  const [numParcelas, setNumParcelas] = useState('2');

  // Últimos lançamentos (coluna lateral) e estado do botão salvar
  const [recentes, setRecentes] = useState<any[]>([]);
  const [salvando, setSalvando] = useState(false);

  // Dados dos novos itens
  const [newFornecedor, setNewFornecedor] = useState({ name: '' });
  const [newPaymentMethod, setNewPaymentMethod] = useState({ name: '' });
  const [newCategory, setNewCategory] = useState({
    name: '',
    type: 'despesa' as 'receita' | 'despesa',
    icon: '💰'
  });

  useEffect(() => {
    if (status === 'loading') return;
    if (!session) {
      router.push('/auth/signin');
      return;
    }
    loadAllData();
  }, [session, status]);

  // Carregar transação para editar
  useEffect(() => {
    if (edit && typeof edit === 'string' && !hasLoadedTransaction.current && fornecedores.length > 0) {
      loadTransactionToEdit(edit);
      hasLoadedTransaction.current = true; // Marca como carregado
    }
  }, [edit, fornecedores.length]);

  const loadTransactionToEdit = async (id: string) => {
    try {
      const res = await fetch('/api/transactions');
      if (res.ok) {
        const transactions = await res.json();
        const transaction = transactions.find((t: any) => t._id === id);
        
        if (transaction) {
          setIsEditing(true);
          setEditingId(id);
          setFornecedorId(transaction.fornecedor?._id || '');
          setPaymentMethodId(transaction.paymentMethod?._id || '');
          setAccountId(transaction.account?._id || transaction.account || '');
          setTipoLancamento(transaction.type);
          setCategoryId(transaction.category?._id || '');
          setValor(transaction.amount.toString());
          
          // Formatar data para input (YYYY-MM-DD)
          const dateObj = new Date(transaction.date);
          const formattedDate = dateObj.toISOString().split('T')[0];
          setData(formattedDate);
          
          setObservacoes(transaction.description || '');
          setTags(transaction.tags || []);
          
          toast.success('✏️ Modo de edição ativado!');
        }
      }
    } catch (error) {
      console.error('Erro ao carregar transação:', error);
      toast.error('❌ Erro ao carregar transação');
    }
  };

  const loadAllData = async () => {
    await Promise.all([
      loadFornecedores(),
      loadPaymentMethods(),
      loadCategories(),
      loadRecentes(),
      loadContas()
    ]);
  };

  const loadRecentes = async () => {
    try {
      const res = await fetch('/api/transactions');
      if (res.ok) {
        const todas = await res.json();
        const hoje = new Date();
        hoje.setHours(23, 59, 59, 999);
        setRecentes(
          todas
            .filter((t: any) => !t.isInvestmentTransfer && new Date(t.date) <= hoje)
            .sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime())
            .slice(0, 6)
        );
      }
    } catch {
      // a lista lateral é só um apoio: se falhar, o formulário continua funcionando
    }
  };

  const loadFornecedores = async () => {
    try {
      const res = await fetch('/api/fornecedores');
      if (res.ok) {
        const data = await res.json();
        console.log('📦 Fornecedores:', data);
        setFornecedores(data);
      }
    } catch (error) {
      console.error('Erro ao carregar fornecedores:', error);
    }
  };

  const loadContas = async () => {
    try {
      const res = await fetch('/api/accounts');
      if (!res.ok) return;
      const lista = (await res.json()).filter((c: any) => !c.archived);
      setContas(lista);
      // Pré-seleciona a última conta usada (só ao criar)
      if (!router.query.edit) {
        const ultima = localStorage.getItem('contafy:ultimaConta');
        if (ultima && lista.some((c: any) => c._id === ultima)) setAccountId(ultima);
      }
    } catch {
      // contas são opcionais: se falhar, o formulário funciona sem elas
    }
  };

  const loadPaymentMethods = async () => {
    try {
      const res = await fetch('/api/payment-methods');
      if (res.ok) {
        const data = await res.json();
        console.log('💳 Formas de pagamento:', data);
        setPaymentMethods(data);
      }
    } catch (error) {
      console.error('Erro ao carregar formas de pagamento:', error);
    }
  };

  const loadCategories = async () => {
    try {
      const res = await fetch('/api/categories');
      if (res.ok) {
        const data = await res.json();
        console.log('🏷️ Categorias:', data);
        setCategories(data);
      }
    } catch (error) {
      console.error('Erro ao carregar categorias:', error);
    }
  };

  // ========== CRIAR FORNECEDOR ==========
  const handleCreateFornecedor = async () => {
    // Validação segura
    if (!newFornecedor.name || !newFornecedor.name.trim()) {
      toast.error('❌ Nome é obrigatório!');
      return;
    }

    try {
      console.log('📤 Criando fornecedor:', newFornecedor);

      const res = await fetch('/api/fornecedores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newFornecedor.name.trim() })
      });

      const data = await res.json();
      console.log('📥 Resposta:', data);

      if (res.ok) {
        toast.success('✅ Fornecedor criado!');
        setShowFornecedorModal(false);
        setNewFornecedor({ name: '' });
        await loadFornecedores();
        setFornecedorId(data._id);
      } else {
        toast.error(data.message || '❌ Erro ao criar');
      }
    } catch (error) {
      console.error('❌ Erro:', error);
      toast.error('❌ Erro ao criar fornecedor');
    }
  };

  // ========== CRIAR FORMA DE PAGAMENTO ==========
  const handleCreatePaymentMethod = async () => {
    // Validação segura
    if (!newPaymentMethod.name || !newPaymentMethod.name.trim()) {
      toast.error('❌ Nome é obrigatório!');
      return;
    }

    try {
      console.log('📤 Criando forma de pagamento:', newPaymentMethod);

      const res = await fetch('/api/payment-methods', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newPaymentMethod.name.trim() })
      });

      const data = await res.json();
      console.log('📥 Resposta:', data);

      if (res.ok) {
        toast.success('✅ Forma de pagamento criada!');
        setShowPaymentModal(false);
        setNewPaymentMethod({ name: '' });
        await loadPaymentMethods();
        setPaymentMethodId(data._id);
      } else {
        toast.error(data.message || '❌ Erro ao criar');
      }
    } catch (error) {
      console.error('❌ Erro:', error);
      toast.error('❌ Erro ao criar forma de pagamento');
    }
  };

  // ========== CRIAR CATEGORIA ==========
  const handleCreateCategory = async () => {
    // Validação segura
    if (!newCategory.name || !newCategory.name.trim()) {
      toast.error('❌ Nome é obrigatório!');
      return;
    }

    try {
      console.log('📤 Criando categoria:', newCategory);

      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newCategory.name.trim(),
          type: newCategory.type,
          icon: newCategory.icon
        })
      });

      const data = await res.json();
      console.log('📥 Resposta:', data);

      if (res.ok) {
        toast.success('✅ Categoria criada!');
        setShowCategoryModal(false);
        setNewCategory({ name: '', type: 'despesa', icon: '💰' });
        await loadCategories();
        setCategoryId(data._id);
      } else {
        toast.error(data.message || '❌ Erro ao criar');
      }
    } catch (error) {
      console.error('❌ Erro:', error);
      toast.error('❌ Erro ao criar categoria');
    }
  };

  // ========== GERENCIAR TAGS ==========
  const handleAddTag = () => {
    if (!tagInput.trim()) return;
    
    const newTag = tagInput.trim(); // Mantém maiúsculas/minúsculas
    
    // Não adicionar duplicatas (case insensitive)
    if (tags.some(tag => tag.text.toLowerCase() === newTag.toLowerCase())) {
      toast.error('❌ Tag já adicionada!');
      return;
    }
    
    // Máximo 5 tags
    if (tags.length >= 5) {
      toast.error('❌ Máximo de 5 tags por transação!');
      return;
    }
    
    setTags([...tags, { text: newTag, color: tagColor }]);
    setTagInput('');
  };

  const handleRemoveTag = (indexToRemove: number) => {
    setTags(tags.filter((_, index) => index !== indexToRemove));
  };

  const handleTagInputKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddTag();
    }
  };

  // Cores predefinidas para seleção rápida
  const tagColors = [
    '#3b82f6', // Azul
    '#10b981', // Verde
    '#f59e0b', // Laranja
    '#ef4444', // Vermelho
    '#8b5cf6', // Roxo
    '#ec4899', // Rosa
    '#14b8a6', // Teal
    '#f97316', // Orange
  ];

  // ========== CRIAR/EDITAR TRANSAÇÃO ==========
  const handleCreateTransaction = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!fornecedorId || !paymentMethodId || !categoryId || !valor || !data) {
      toast.error('❌ Preencha todos os campos obrigatórios!');
      return;
    }

    setSalvando(true);
    try {
      const transactionData = {
        fornecedor: fornecedorId,
        paymentMethod: paymentMethodId,
        account: accountId || null,
        type: tipoLancamento,
        category: categoryId,
        amount: parseFloat(valor),
        date: data,
        description: observacoes,
        tags: tags,
        ...(!isEditing && repeticao === 'parcelada' ? { parcelas: parseInt(numParcelas) } : {}),
        ...(!isEditing && repeticao === 'recorrente' ? { recorrente: true } : {}),
      };

      if (!isEditing && repeticao === 'parcelada') {
        const n = parseInt(numParcelas);
        if (!n || n < 2 || n > 72) {
          toast.error('Informe de 2 a 72 parcelas');
          return;
        }
      }

      // Se estiver editando, fazer PUT
      if (isEditing && editingId) {
        const res = await fetch(`/api/transactions?id=${editingId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(transactionData)
        });

        if (res.ok) {
          toast.success('✅ Transação atualizada com sucesso!');
          router.push('/historico');
        } else {
          const error = await res.json();
          toast.error(error.message || '❌ Erro ao atualizar transação');
        }
      } else {
        // Se não estiver editando, fazer POST (criar nova)
        const res = await fetch('/api/transactions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(transactionData)
        });

        if (res.ok) {
          toast.success(
            repeticao === 'parcelada'
              ? `✅ Compra parcelada em ${numParcelas}x criada!`
              : repeticao === 'recorrente'
              ? '✅ Lançamento recorrente criado! Ele se repetirá todo mês.'
              : '✅ Transação criada com sucesso!'
          );
          try {
            if (accountId) localStorage.setItem('contafy:ultimaConta', accountId);
          } catch {}
          limparFormulario();
          loadRecentes();
        } else {
          const error = await res.json();
          toast.error(error.message || '❌ Erro ao criar transação');
        }
      }
    } catch (error) {
      console.error('❌ Erro:', error);
      toast.error(isEditing ? '❌ Erro ao atualizar transação' : '❌ Erro ao criar transação');
    } finally {
      setSalvando(false);
    }
  };

  const limparFormulario = () => {
    setFornecedorId('');
    setPaymentMethodId('');
    setCategoryId('');
    setValor('');
    setData(dataRelativa(0));
    setObservacoes('');
    setTags([]);
    setTagInput('');
    setRepeticao('unica');
    setNumParcelas('2');
  };

  // Filtrar categorias por tipo
  const categoriasFiltradas = categories.filter(c => c.type === tipoLancamento);

  // Dados usados no card de resumo
  const categoriaSelecionada = categories.find(c => c._id === categoryId);
  const fornecedorSelecionado = fornecedores.find(f => f._id === fornecedorId);
  const pagamentoSelecionado = paymentMethods.find(p => p._id === paymentMethodId);
  const valorNumero = parseFloat(valor) || 0;
  const parcelasNumero = parseInt(numParcelas) || 0;

  // Classes repetidas dos campos
  const labelCls = 'block text-sm font-medium text-gray-700 mb-1.5';
  const inputCls = 'w-full px-3.5 py-2.5 border-2 border-gray-300 rounded-xl bg-white';

  return (
    <>
      <Head>
        <title>{isEditing ? 'Editar lançamento' : 'Novo lançamento'} · Contafy</title>
      </Head>

      <Layout>
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          {/* ===== Coluna do formulário ===== */}
          <form onSubmit={handleCreateTransaction} className="xl:col-span-2 space-y-6">
            {isEditing && (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-yellow-300 bg-yellow-50 px-4 py-3">
                <span className="text-sm text-yellow-800">
                  ✏️ <strong>Editando um lançamento.</strong> Altere os campos e clique em &quot;Salvar alterações&quot;.
                </span>
                <button
                  type="button"
                  onClick={() => router.push('/historico')}
                  className="ml-auto text-sm font-medium text-yellow-800 hover:underline"
                >
                  Cancelar edição
                </button>
              </div>
            )}

            {/* 1. Tipo, valor e data */}
            <section className="bg-white rounded-2xl shadow-lg p-6">
              <div className="inline-flex rounded-xl bg-gray-100 p-1 mb-6">
                {(['despesa', 'receita'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      if (t === tipoLancamento) return;
                      setTipoLancamento(t);
                      setCategoryId('');
                    }}
                    className={`px-5 py-2 rounded-lg text-sm font-semibold transition-colors ${
                      tipoLancamento === t
                        ? t === 'despesa'
                          ? 'bg-white text-red-600 shadow'
                          : 'bg-white text-green-600 shadow'
                        : 'text-gray-500 hover:text-gray-800'
                    }`}
                  >
                    {t === 'despesa' ? '↓ Despesa' : '↑ Receita'}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className={labelCls}>
                    Valor {repeticao === 'parcelada' && !isEditing ? 'total da compra' : ''}
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg font-semibold text-gray-400">
                      R$
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      inputMode="decimal"
                      value={valor}
                      onChange={(e) => setValor(e.target.value)}
                      className={`w-full rounded-xl border-2 border-gray-300 py-3 pl-12 pr-4 text-2xl font-bold tabular ${
                        tipoLancamento === 'despesa' ? 'text-red-600' : 'text-green-600'
                      }`}
                      placeholder="0,00"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className={labelCls}>Data</label>
                  <input
                    type="date"
                    value={data}
                    onChange={(e) => setData(e.target.value)}
                    className={`${inputCls} py-3.5`}
                    required
                  />
                  <div className="mt-2 flex gap-2">
                    {[
                      { label: 'Hoje', dias: 0 },
                      { label: 'Ontem', dias: -1 },
                    ].map((atalho) => (
                      <button
                        key={atalho.label}
                        type="button"
                        onClick={() => setData(dataRelativa(atalho.dias))}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                          data === dataRelativa(atalho.dias)
                            ? 'border-blue-600 bg-blue-50 text-blue-700'
                            : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                        }`}
                      >
                        {atalho.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* 2. Detalhes */}
            <section className="bg-white rounded-2xl shadow-lg p-6">
              <h3 className="text-base font-semibold text-gray-800 mb-4">Detalhes</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    label: tipoLancamento === 'receita' ? 'Categoria da receita' : 'Categoria da despesa',
                    value: categoryId,
                    onChange: setCategoryId,
                    placeholder: 'Selecione',
                    options: categoriasFiltradas.map((c) => ({ id: c._id, nome: `${c.icon || ''} ${c.name}`.trim() })),
                    onAdd: () => {
                      setNewCategory({ ...newCategory, type: tipoLancamento });
                      setShowCategoryModal(true);
                    },
                    addTitle: 'Nova categoria',
                  },
                  {
                    label: tipoLancamento === 'receita' ? 'Recebido de' : 'Pago para',
                    value: fornecedorId,
                    onChange: setFornecedorId,
                    placeholder: 'Selecione',
                    options: fornecedores.map((f) => ({ id: f._id, nome: f.name })),
                    onAdd: () => setShowFornecedorModal(true),
                    addTitle: 'Novo fornecedor/cliente',
                  },
                  {
                    label: 'Forma de pagamento',
                    value: paymentMethodId,
                    onChange: setPaymentMethodId,
                    placeholder: 'Selecione',
                    options: paymentMethods.map((p) => ({ id: p._id, nome: p.name })),
                    onAdd: () => setShowPaymentModal(true),
                    addTitle: 'Nova forma de pagamento',
                  },
                ].map((campo) => (
                  <div key={campo.label}>
                    <label className={labelCls}>{campo.label}</label>
                    <div className="flex gap-2">
                      <select
                        value={campo.value}
                        onChange={(e) => campo.onChange(e.target.value)}
                        className={`${inputCls} min-w-0 flex-1`}
                        required
                      >
                        <option value="">{campo.placeholder}</option>
                        {campo.options.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.nome}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={campo.onAdd}
                        title={campo.addTitle}
                        className="flex h-[46px] w-11 shrink-0 items-center justify-center rounded-xl border-2 border-gray-200 text-xl font-semibold text-gray-500 hover:border-blue-600 hover:text-blue-600 transition-colors"
                      >
                        +
                      </button>
                    </div>
                    {campo.options.length === 0 && (
                      <p className="mt-1 text-xs text-gray-500">Nenhum cadastrado. Clique em + para criar.</p>
                    )}
                  </div>
                ))}
              </div>

              {/* Conta ou cartão */}
              <div className="mt-4">
                <label className={labelCls}>
                  {tipoLancamento === 'receita' ? 'Entrou em' : 'Saiu de'}{' '}
                  <span className="font-normal text-gray-400">(conta ou cartão, opcional)</span>
                </label>
                {contas.length === 0 ? (
                  <p className="text-sm text-gray-500">
                    Cadastre suas contas e cartões em{' '}
                    <Link href="/contas-e-cartoes" className="font-medium text-blue-600 hover:underline">
                      Contas e cartões
                    </Link>{' '}
                    para acompanhar o saldo de cada uma e a fatura do cartão.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setAccountId('')}
                      className={`rounded-xl border-2 px-3 py-2 text-sm font-medium ${
                        !accountId ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-600 hover:border-gray-300'
                      }`}
                    >
                      Não informar
                    </button>
                    {contas.map((c) => (
                      <button
                        key={c._id}
                        type="button"
                        onClick={() => setAccountId(c._id)}
                        className={`rounded-xl border-2 px-3 py-2 text-sm font-medium ${
                          accountId === c._id ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-600 hover:border-gray-300'
                        }`}
                      >
                        {c.type === 'cartao' ? '💳' : c.type === 'poupanca' ? '🐷' : c.type === 'carteira' ? '👛' : '🏦'} {c.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* 3. Repetição (só ao criar) */}
            {!isEditing && (
              <section className="bg-white rounded-2xl shadow-lg p-6 space-y-4">
                <h3 className="text-base font-semibold text-gray-800">Repetição</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { id: 'unica', titulo: 'Única', desc: 'Acontece uma vez' },
                    { id: 'parcelada', titulo: 'Parcelada', desc: 'Divide o total em parcelas mensais' },
                    { id: 'recorrente', titulo: 'Todo mês', desc: 'Aluguel, salário, assinaturas' },
                  ].map((op) => (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => setRepeticao(op.id as any)}
                      className={`text-left rounded-xl border-2 px-4 py-3 transition-colors ${
                        repeticao === op.id ? 'border-blue-600 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <span className="block text-sm font-semibold text-gray-800">{op.titulo}</span>
                      <span className="block text-xs text-gray-500">{op.desc}</span>
                    </button>
                  ))}
                </div>

                {repeticao === 'parcelada' && (
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="text-sm text-gray-700">Número de parcelas</label>
                    <input
                      type="number"
                      min={2}
                      max={72}
                      value={numParcelas}
                      onChange={(e) => setNumParcelas(e.target.value)}
                      className="w-24 px-3 py-2 border-2 border-gray-300 rounded-lg"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {[2, 3, 6, 10, 12].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setNumParcelas(String(n))}
                          className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                            numParcelas === String(n)
                              ? 'border-blue-600 bg-blue-50 text-blue-700'
                              : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                          }`}
                        >
                          {n}x
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {repeticao === 'recorrente' && (
                  <p className="text-sm text-gray-600">
                    Será lançado todo dia <strong>{data ? Number(data.split('-')[2]) : '—'}</strong> de cada mês,
                    começando na data escolhida. Você pode pausar ou encerrar em <strong>Recorrências</strong>.
                  </p>
                )}
              </section>
            )}

            {/* 4. Tags e observações */}
            <section className="bg-white rounded-2xl shadow-lg p-6">
              <h3 className="text-base font-semibold text-gray-800 mb-4">
                Tags e observações <span className="font-normal text-gray-400">(opcional)</span>
              </h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <label className={labelCls}>Tags ({tags.length}/5)</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={handleTagInputKeyPress}
                      className={`${inputCls} min-w-0 flex-1`}
                      placeholder="Ex.: viagem, trabalho"
                      maxLength={20}
                    />
                    <button
                      type="button"
                      onClick={handleAddTag}
                      className="rounded-xl border-2 border-gray-200 px-4 text-sm font-semibold text-gray-600 hover:border-blue-600 hover:text-blue-600"
                    >
                      Adicionar
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {tagColors.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setTagColor(color)}
                        className={`h-6 w-6 rounded-full transition-transform ${
                          tagColor === color ? 'ring-2 ring-offset-2 ring-gray-400 scale-110' : 'hover:scale-110'
                        }`}
                        style={{ backgroundColor: color }}
                        title={color}
                      />
                    ))}
                    <input
                      type="color"
                      value={tagColor}
                      onChange={(e) => setTagColor(e.target.value)}
                      className="h-6 w-6 cursor-pointer rounded-full border border-gray-300"
                      title="Outra cor"
                    />
                  </div>
                  {tags.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {tags.map((tag, index) => (
                        <span
                          key={index}
                          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-white"
                          style={{ backgroundColor: tag.color }}
                        >
                          #{tag.text}
                          <button
                            type="button"
                            onClick={() => handleRemoveTag(index)}
                            className="rounded-full px-1 hover:bg-white/25"
                            aria-label={`Remover tag ${tag.text}`}
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className={labelCls}>Observações</label>
                  <textarea
                    value={observacoes}
                    onChange={(e) => setObservacoes(e.target.value)}
                    className={`${inputCls} resize-none`}
                    rows={4}
                    placeholder="Ex.: compra do mês, presente de aniversário..."
                  />
                </div>
              </div>
            </section>

            {/* Ações */}
            <div className="flex flex-wrap items-center justify-end gap-3">
              {!isEditing && (
                <button
                  type="button"
                  onClick={limparFormulario}
                  className="rounded-xl border border-gray-200 bg-white px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                >
                  Limpar
                </button>
              )}
              <button
                type="submit"
                disabled={salvando}
                className="rounded-xl bg-blue-600 px-8 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
              >
                {salvando ? 'Salvando...' : isEditing ? 'Salvar alterações' : 'Salvar lançamento'}
              </button>
            </div>
          </form>

          {/* ===== Coluna lateral: resumo + últimos ===== */}
          <aside className="space-y-6 xl:sticky xl:top-24">
            <div className="bg-white rounded-2xl shadow-lg p-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-4">Resumo</p>
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-xl text-xl ${
                    tipoLancamento === 'despesa' ? 'bg-red-50' : 'bg-green-50'
                  }`}
                >
                  {categoriaSelecionada?.icon || (tipoLancamento === 'despesa' ? '↓' : '↑')}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-gray-800">
                    {categoriaSelecionada?.name || (tipoLancamento === 'despesa' ? 'Despesa' : 'Receita')}
                  </p>
                  <p className="truncate text-sm text-gray-500">{fornecedorSelecionado?.name || 'Sem fornecedor'}</p>
                </div>
              </div>

              <p
                className={`mt-5 text-3xl font-bold tracking-tight tabular ${
                  tipoLancamento === 'despesa' ? 'text-red-600' : 'text-green-600'
                }`}
              >
                {tipoLancamento === 'despesa' ? '- ' : '+ '}
                {brl(valorNumero)}
              </p>

              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-gray-500">Data</dt>
                  <dd className="text-gray-800">{data ? new Date(data + 'T12:00:00').toLocaleDateString('pt-BR') : '—'}</dd>
                </div>
                {accountId && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-gray-500">Conta</dt>
                    <dd className="truncate text-gray-800">{contas.find((c) => c._id === accountId)?.name}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-4">
                  <dt className="text-gray-500">Pagamento</dt>
                  <dd className="truncate text-gray-800">{pagamentoSelecionado?.name || '—'}</dd>
                </div>
                {!isEditing && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-gray-500">Repetição</dt>
                    <dd className="text-gray-800">
                      {repeticao === 'unica' ? 'Única' : repeticao === 'recorrente' ? 'Todo mês' : `${parcelasNumero}x`}
                    </dd>
                  </div>
                )}
              </dl>

              {!isEditing && repeticao === 'parcelada' && parcelasNumero >= 2 && valorNumero > 0 && (
                <div className="mt-4 rounded-xl bg-gray-50 p-3">
                  <p className="text-sm text-gray-700">
                    <strong>{parcelasNumero}x</strong> de <strong>{brl(valorNumero / parcelasNumero)}</strong>
                  </p>
                  {data && (
                    <p className="text-xs text-gray-500 mt-1">
                      Última parcela em{' '}
                      {(() => {
                        const d = new Date(data + 'T12:00:00');
                        d.setMonth(d.getMonth() + parcelasNumero - 1);
                        return d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
                      })()}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl shadow-lg">
              <div className="flex items-center justify-between px-6 pt-5 pb-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Últimos lançamentos</p>
                <button type="button" onClick={() => router.push('/historico')} className="text-xs font-medium text-blue-600 hover:underline">
                  Ver todos
                </button>
              </div>
              {recentes.length === 0 ? (
                <p className="px-6 pb-5 text-sm text-gray-500">Nenhum lançamento ainda.</p>
              ) : (
                <ul>
                  {recentes.map((t) => (
                    <li key={t._id} className="flex items-center gap-3 border-t border-gray-100 px-6 py-3">
                      <span className="text-lg">{t.category?.icon || '•'}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-gray-800">
                          {t.fornecedor?.name || t.fornecedor?.nome || t.category?.name || 'Lançamento'}
                        </p>
                        <p className="text-xs text-gray-500">{new Date(t.date).toLocaleDateString('pt-BR')}</p>
                      </div>
                      <p className={`text-sm font-semibold tabular ${t.type === 'receita' ? 'text-green-600' : 'text-red-600'}`}>
                        {t.type === 'receita' ? '+' : '-'} {brl(t.amount)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>


        {/* MODAL: CRIAR FORNECEDOR */}
        {showFornecedorModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
              <h2 className="text-2xl font-bold text-gray-800 mb-6">
                ➕ Novo Fornecedor
              </h2>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Nome *
                </label>
                <input
                  type="text"
                  value={newFornecedor.name}
                  onChange={(e) => setNewFornecedor({ name: e.target.value })}
                  className="w-full px-4 py-2 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="Ex: Posto Shell"
                  autoFocus
                />
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => {
                    setShowFornecedorModal(false);
                    setNewFornecedor({ name: '' });
                  }}
                  className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-800 px-4 py-2 rounded-lg font-semibold"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleCreateFornecedor}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-semibold"
                >
                  Adicionar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: CRIAR FORMA DE PAGAMENTO */}
        {showPaymentModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
              <h2 className="text-2xl font-bold text-gray-800 mb-6">
                ➕ Nova Forma de Pagamento
              </h2>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Nome *
                </label>
                <input
                  type="text"
                  value={newPaymentMethod.name}
                  onChange={(e) => setNewPaymentMethod({ name: e.target.value })}
                  className="w-full px-4 py-2 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="Ex: PIX"
                  autoFocus
                />
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => {
                    setShowPaymentModal(false);
                    setNewPaymentMethod({ name: '' });
                  }}
                  className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-800 px-4 py-2 rounded-lg font-semibold"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleCreatePaymentMethod}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-semibold"
                >
                  Adicionar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: CRIAR CATEGORIA */}
        {showCategoryModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
              <h2 className="text-2xl font-bold text-gray-800 mb-6">
                ➕ Nova Categoria
              </h2>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Nome *
                  </label>
                  <input
                    type="text"
                    value={newCategory.name}
                    onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
                    className="w-full px-4 py-2 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="Ex: Alimentação"
                    autoFocus
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Tipo *
                  </label>
                  <select
                    value={newCategory.type}
                    onChange={(e) => setNewCategory({ ...newCategory, type: e.target.value as 'receita' | 'despesa' })}
                    className="w-full px-4 py-2 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="despesa">↘ Despesa</option>
                    <option value="receita">↗ Receita</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Ícone
                  </label>
                  <div className="grid grid-cols-6 gap-2">
                    {['💰', '🍔', '🚗', '🏠', '💊', '🎓', '🎮', '✈️', '👕', '📱', '🛒', '⚡'].map((icon) => (
                      <button
                        key={icon}
                        type="button"
                        onClick={() => setNewCategory({ ...newCategory, icon })}
                        className={`text-2xl p-3 rounded-lg border-2 transition-all ${
                          newCategory.icon === icon
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-300 hover:border-gray-400'
                        }`}
                      >
                        {icon}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => {
                    setShowCategoryModal(false);
                    setNewCategory({ name: '', type: 'despesa', icon: '💰' });
                  }}
                  className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-800 px-4 py-2 rounded-lg font-semibold"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleCreateCategory}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-semibold"
                >
                  Adicionar
                </button>
              </div>
            </div>
          </div>
        )}
      </Layout>
    </>
  );
}