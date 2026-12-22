import { useState, useEffect, useMemo } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { toast } from 'react-hot-toast';
import { usePrivacy } from '@/context/PrivacyContext';
import Layout from '@/components/Layout/Layout';
import { formatCurrency } from '@/lib/utils';

interface Item {
  _id: string;
  name: string;
  type?: 'receita' | 'despesa';
  icon?: string;
  budget?: number | null;
  category?: string;
  phone?: string;
  email?: string;
}

interface Conta {
  name: string;
  email: string;
  temSenha: boolean;
  temGoogle: boolean;
  criadoEm?: string;
}

type Aba = 'conta' | 'categorias' | 'fornecedores' | 'pagamentos';

const ABAS: { id: Aba; label: string; desc: string; icone: string }[] = [
  { id: 'conta', label: 'Minha conta', desc: 'Nome, senha e exclusão', icone: '👤' },
  { id: 'categorias', label: 'Categorias', desc: 'Tipos de receita e despesa', icone: '🏷️' },
  { id: 'fornecedores', label: 'Fornecedores', desc: 'Para quem paga ou de quem recebe', icone: '🏢' },
  { id: 'pagamentos', label: 'Formas de pagamento', desc: 'Pix, cartões, dinheiro...', icone: '💳' },
];

const ENDPOINTS: Record<Exclude<Aba, 'conta'>, string> = {
  categorias: '/api/categories',
  fornecedores: '/api/fornecedores',
  pagamentos: '/api/payment-methods',
};

const NOME_ITEM: Record<Exclude<Aba, 'conta'>, string> = {
  categorias: 'categoria',
  fornecedores: 'fornecedor',
  pagamentos: 'forma de pagamento',
};

const ICONES_CATEGORIA = ['💰', '🛒', '🏠', '🚗', '🍔', '💡', '📱', '🎮', '🏥', '🎓', '✈️', '👕', '🐶', '🎁', '💼', '📈', '🧾', '⛽'];

const labelCls = 'block text-sm font-medium text-gray-700 mb-1.5';
const inputCls = 'w-full px-3.5 py-2.5 border-2 border-gray-300 rounded-xl bg-white';

export default function Configuracoes() {
  usePrivacy(); // re-renderiza quando o modo privado muda
  const { update } = useSession();
  const router = useRouter();

  const abaDaUrl = router.query.aba as Aba | undefined;
  const [aba, setAba] = useState<Aba>('conta');

  // Permite abrir direto uma aba: /configuracoes?aba=categorias
  useEffect(() => {
    if (abaDaUrl && ABAS.some((a) => a.id === abaDaUrl)) setAba(abaDaUrl);
  }, [abaDaUrl]);

  // ===== Lista de itens (categorias, fornecedores, pagamentos) =====
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);
  const [busca, setBusca] = useState('');
  const [tipoCategoria, setTipoCategoria] = useState<'despesa' | 'receita'>('despesa');

  const [modalAberto, setModalAberto] = useState(false);
  const [editando, setEditando] = useState<Item | null>(null);
  const [form, setForm] = useState({ name: '', type: 'despesa', icon: '💰', budget: '', category: '', phone: '', email: '' });
  const [salvando, setSalvando] = useState(false);

  const carregarItens = async (a: Aba) => {
    if (a === 'conta') return;
    setLoading(true);
    try {
      const res = await fetch(ENDPOINTS[a]);
      if (!res.ok) throw new Error();
      setItems(await res.json());
    } catch {
      toast.error('Erro ao carregar a lista');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setBusca('');
    setItems([]);
    carregarItens(aba);
  }, [aba]);

  const itensVisiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return items
      .filter((i) => aba !== 'categorias' || (i.type || 'despesa') === tipoCategoria)
      .filter((i) => !termo || (i.name || '').toLowerCase().includes(termo))
      .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'pt-BR'));
  }, [items, busca, aba, tipoCategoria]);

  const abrirNovo = () => {
    setEditando(null);
    setForm({ name: '', type: tipoCategoria, icon: '💰', budget: '', category: '', phone: '', email: '' });
    setModalAberto(true);
  };

  const abrirEdicao = (item: Item) => {
    setEditando(item);
    setForm({
      name: item.name || '',
      type: item.type || 'despesa',
      icon: item.icon || '💰',
      budget: item.budget ? String(item.budget) : '',
      category: item.category || '',
      phone: item.phone || '',
      email: item.email || '',
    });
    setModalAberto(true);
  };

  const salvarItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (aba === 'conta') return;
    if (!form.name.trim()) {
      toast.error('Nome é obrigatório');
      return;
    }

    let body: any = { name: form.name.trim() };
    if (aba === 'categorias') {
      body = { ...body, type: form.type, icon: form.icon };
      if (form.type === 'despesa') body.budget = form.budget === '' ? null : Number(form.budget);
    }
    if (aba === 'fornecedores') {
      body = { ...body, category: form.category, phone: form.phone, email: form.email };
    }

    setSalvando(true);
    try {
      const url = editando ? `${ENDPOINTS[aba]}?id=${editando._id}` : ENDPOINTS[aba];
      const res = await fetch(url, {
        method: editando ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Erro ao salvar');

      // POST de categoria não recebe "budget": salva o limite logo em seguida
      if (!editando && aba === 'categorias' && body.budget && data?._id) {
        await fetch(`${ENDPOINTS.categorias}?id=${data._id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ budget: body.budget }),
        });
      }

      toast.success(editando ? 'Alterações salvas' : `${NOME_ITEM[aba][0].toUpperCase() + NOME_ITEM[aba].slice(1)} criada(o)`);
      if (aba === 'categorias') setTipoCategoria(form.type as any);
      setModalAberto(false);
      carregarItens(aba);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSalvando(false);
    }
  };

  const excluirItem = async (item: Item) => {
    if (aba === 'conta') return;
    if (!confirm(`Excluir "${item.name}"?`)) return;
    try {
      const res = await fetch(`${ENDPOINTS[aba]}?id=${item._id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Erro ao excluir');
      toast.success('Excluído');
      carregarItens(aba);
    } catch (err: any) {
      // Ex.: "Não dá para excluir: esta categoria está em uso em 12 lançamento(s)..."
      toast.error(err.message, { duration: 6000 });
    }
  };

  // ===== Conta =====
  const [conta, setConta] = useState<Conta | null>(null);
  const [nome, setNome] = useState('');
  const [senhas, setSenhas] = useState({ atual: '', nova: '', confirmar: '' });
  const [modalExcluir, setModalExcluir] = useState(false);
  const [textoConfirmacao, setTextoConfirmacao] = useState('');

  useEffect(() => {
    if (aba !== 'conta' || conta) return;
    fetch('/api/user/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setConta(d);
          setNome(d.name);
        }
      })
      .catch(() => toast.error('Erro ao carregar sua conta'));
  }, [aba, conta]);

  const salvarNome = async () => {
    const res = await fetch('/api/user/me', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: nome }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      toast.success('Nome atualizado');
      setConta((c) => (c ? { ...c, name: data.name } : c));
      update(); // atualiza o nome mostrado no menu (quando a sessão permitir)
    } else toast.error(data.message || 'Erro ao salvar');
  };

  const trocarSenha = async (e: React.FormEvent) => {
    e.preventDefault();
    if (senhas.nova.length < 8) return toast.error('A nova senha precisa ter pelo menos 8 caracteres');
    if (senhas.nova !== senhas.confirmar) return toast.error('As senhas não coincidem');

    const res = await fetch('/api/user/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword: senhas.atual, newPassword: senhas.nova }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      toast.success(data.message);
      setSenhas({ atual: '', nova: '', confirmar: '' });
      setConta((c) => (c ? { ...c, temSenha: true } : c));
    } else toast.error(data.message || 'Erro ao alterar a senha');
  };

  const excluirConta = async () => {
    if (textoConfirmacao !== 'EXCLUIR MINHA CONTA') return;
    const res = await fetch('/api/user/delete', { method: 'DELETE' });
    if (res.ok) {
      toast.success('Conta excluída. Até logo!');
      setTimeout(() => signOut({ callbackUrl: '/' }), 1500);
    } else toast.error('Erro ao excluir a conta');
  };

  const abaAtual = ABAS.find((a) => a.id === aba)!;

  return (
    <>
      <Head>
        <title>Configurações · Contafy</title>
      </Head>

      <Layout>
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
          {/* Menu de abas */}
          <nav className="bg-white rounded-2xl shadow-lg p-2 lg:sticky lg:top-24">
            <div className="flex lg:flex-col gap-1 overflow-x-auto">
              {ABAS.map((a) => (
                <button
                  key={a.id}
                  onClick={() => {
                    setAba(a.id);
                    router.replace({ pathname: '/configuracoes', query: { aba: a.id } }, undefined, { shallow: true });
                  }}
                  className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                    aba === a.id ? 'bg-blue-50 text-blue-700' : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <span className="text-lg">{a.icone}</span>
                  <span>
                    <span className="block text-sm font-semibold">{a.label}</span>
                    <span className="hidden lg:block text-xs text-gray-500">{a.desc}</span>
                  </span>
                </button>
              ))}
            </div>
          </nav>

          <div className="lg:col-span-3 space-y-6">
            {/* ================= CONTA ================= */}
            {aba === 'conta' && (
              <>
                <section className="bg-white rounded-2xl shadow-lg p-6">
                  <h3 className="text-base font-semibold text-gray-800 mb-1">Dados da conta</h3>
                  <p className="text-sm text-gray-500 mb-5">
                    {conta?.criadoEm
                      ? `Conta criada em ${new Date(conta.criadoEm).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })}`
                      : 'Carregando...'}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className={labelCls}>Nome</label>
                      <input value={nome} onChange={(e) => setNome(e.target.value)} className={inputCls} maxLength={80} />
                    </div>
                    <div>
                      <label className={labelCls}>E-mail</label>
                      <input value={conta?.email || ''} disabled className={`${inputCls} bg-gray-50 text-gray-500`} />
                      <p className="text-xs text-gray-500 mt-1">O e-mail é o seu login e não pode ser alterado.</p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <button
                      onClick={salvarNome}
                      disabled={!conta || nome.trim() === conta.name}
                      className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      Salvar nome
                    </button>
                    {conta && (
                      <span className="text-xs text-gray-500">
                        Formas de entrar: {[conta.temGoogle && 'Google', conta.temSenha && 'e-mail e senha'].filter(Boolean).join(' e ') || '—'}
                      </span>
                    )}
                  </div>
                </section>

                <section className="bg-white rounded-2xl shadow-lg p-6">
                  <h3 className="text-base font-semibold text-gray-800 mb-1">{conta?.temSenha ? 'Alterar senha' : 'Criar uma senha'}</h3>
                  <p className="text-sm text-gray-500 mb-5">
                    {conta?.temSenha
                      ? 'Use pelo menos 8 caracteres.'
                      : 'Você entra com o Google. Se criar uma senha, também poderá entrar com e-mail e senha.'}
                  </p>
                  <form onSubmit={trocarSenha} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                    {conta?.temSenha && (
                      <div>
                        <label className={labelCls}>Senha atual</label>
                        <input
                          type="password"
                          autoComplete="current-password"
                          value={senhas.atual}
                          onChange={(e) => setSenhas({ ...senhas, atual: e.target.value })}
                          className={inputCls}
                          required
                        />
                      </div>
                    )}
                    <div>
                      <label className={labelCls}>Nova senha</label>
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={senhas.nova}
                        onChange={(e) => setSenhas({ ...senhas, nova: e.target.value })}
                        className={inputCls}
                        minLength={8}
                        required
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Confirmar nova senha</label>
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={senhas.confirmar}
                        onChange={(e) => setSenhas({ ...senhas, confirmar: e.target.value })}
                        className={inputCls}
                        required
                      />
                    </div>
                    <div className="md:col-span-3">
                      <button type="submit" className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
                        {conta?.temSenha ? 'Alterar senha' : 'Criar senha'}
                      </button>
                    </div>
                  </form>
                </section>

                <section className="rounded-2xl border border-red-200 bg-red-50 p-6">
                  <h3 className="text-base font-semibold text-red-700 mb-1">Excluir conta</h3>
                  <p className="text-sm text-gray-700 mb-4">
                    Apaga para sempre sua conta e <strong>todos</strong> os seus dados: lançamentos, investimentos, recorrências,
                    metas, categorias, fornecedores e formas de pagamento. Não dá para desfazer.
                  </p>
                  <button
                    onClick={() => setModalExcluir(true)}
                    className="rounded-xl border border-red-300 bg-white px-5 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-600 hover:text-white transition-colors"
                  >
                    Excluir minha conta
                  </button>
                </section>
              </>
            )}

            {/* ================= LISTAS ================= */}
            {aba !== 'conta' && (
              <section className="bg-white rounded-2xl shadow-lg">
                <div className="flex flex-wrap items-center gap-3 px-5 py-4 border-b border-gray-200">
                  <div className="mr-auto">
                    <h3 className="text-base font-semibold text-gray-800">{abaAtual.label}</h3>
                    <p className="text-xs text-gray-500">{abaAtual.desc}</p>
                  </div>

                  {aba === 'categorias' && (
                    <div className="inline-flex rounded-lg bg-gray-100 p-1">
                      {(['despesa', 'receita'] as const).map((t) => (
                        <button
                          key={t}
                          onClick={() => setTipoCategoria(t)}
                          className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                            tipoCategoria === t ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-800'
                          }`}
                        >
                          {t === 'despesa' ? 'Despesas' : 'Receitas'}
                        </button>
                      ))}
                    </div>
                  )}

                  <input
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="Buscar..."
                    className="w-40 px-3 py-2 text-sm border border-gray-300 rounded-lg"
                  />
                  <button
                    onClick={abrirNovo}
                    className="rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    + Nova {aba === 'fornecedores' ? '(o) fornecedor' : NOME_ITEM[aba]}
                  </button>
                </div>

                {loading ? (
                  <p className="p-6 text-sm text-gray-500">Carregando...</p>
                ) : itensVisiveis.length === 0 ? (
                  <div className="p-10 text-center">
                    <p className="font-medium text-gray-700">
                      {busca ? 'Nada encontrado' : `Nenhum(a) ${NOME_ITEM[aba]} cadastrado(a)`}
                    </p>
                    {!busca && (
                      <button onClick={abrirNovo} className="mt-2 text-sm font-medium text-blue-600 hover:underline">
                        Cadastrar agora
                      </button>
                    )}
                  </div>
                ) : (
                  <ul>
                    {itensVisiveis.map((item) => (
                      <li key={item._id} className="flex items-center gap-3 border-b border-gray-100 last:border-0 px-5 py-3 hover:bg-gray-50">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-lg">
                          {aba === 'categorias' ? item.icon || '💰' : aba === 'fornecedores' ? '🏢' : '💳'}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-gray-800">{item.name || '(sem nome)'}</p>
                          {aba === 'fornecedores' && (item.category || item.phone || item.email) && (
                            <p className="truncate text-xs text-gray-500">
                              {[item.category, item.phone, item.email].filter(Boolean).join(' · ')}
                            </p>
                          )}
                          {aba === 'categorias' && item.type === 'despesa' && (
                            <p className="text-xs text-gray-500">
                              {item.budget ? `Limite mensal: ${formatCurrency(item.budget)}` : 'Sem limite mensal'}
                            </p>
                          )}
                        </div>
                        <div className="flex gap-1">
                          <button
                            onClick={() => abrirEdicao(item)}
                            title="Editar"
                            aria-label={`Editar ${item.name}`}
                            className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-blue-600"
                          >
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M15.2 5.2l3.6 3.6M4 20l4.5-1 10.3-10.3a2.5 2.5 0 00-3.5-3.5L5 15.5 4 20z" />
                            </svg>
                          </button>
                          <button
                            onClick={() => excluirItem(item)}
                            title="Excluir"
                            aria-label={`Excluir ${item.name}`}
                            className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-red-600"
                          >
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M10 11v6m4-6v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3" />
                            </svg>
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {itensVisiveis.length > 0 && (
                  <p className="px-5 py-3 text-xs text-gray-500 border-t border-gray-100">
                    {itensVisiveis.length} {itensVisiveis.length === 1 ? 'item' : 'itens'}
                    {aba === 'categorias' && ' · itens em uso em lançamentos não podem ser excluídos, só renomeados'}
                  </p>
                )}
              </section>
            )}
          </div>
        </div>

        {/* Modal: criar/editar item */}
        {modalAberto && aba !== 'conta' && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4" onClick={() => setModalAberto(false)}>
            <form
              onSubmit={salvarItem}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 space-y-4"
            >
              <h3 className="text-lg font-semibold text-gray-800">
                {editando ? 'Editar' : 'Nova(o)'} {NOME_ITEM[aba]}
              </h3>

              <div>
                <label className={labelCls}>Nome</label>
                <input
                  autoFocus
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className={inputCls}
                  required
                  maxLength={60}
                />
              </div>

              {aba === 'categorias' && (
                <>
                  <div>
                    <label className={labelCls}>Tipo</label>
                    <div className="grid grid-cols-2 rounded-xl bg-gray-100 p-1">
                      {(['despesa', 'receita'] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setForm({ ...form, type: t })}
                          className={`rounded-lg py-2 text-sm font-semibold ${
                            form.type === t ? `bg-white shadow ${t === 'despesa' ? 'text-red-600' : 'text-green-600'}` : 'text-gray-500'
                          }`}
                        >
                          {t === 'despesa' ? 'Despesa' : 'Receita'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Ícone</label>
                    <div className="flex flex-wrap gap-1.5">
                      {ICONES_CATEGORIA.map((ic) => (
                        <button
                          key={ic}
                          type="button"
                          onClick={() => setForm({ ...form, icon: ic })}
                          className={`h-9 w-9 rounded-lg border-2 text-lg ${form.icon === ic ? 'border-blue-600 bg-blue-50' : 'border-gray-200'}`}
                        >
                          {ic}
                        </button>
                      ))}
                    </div>
                  </div>
                  {form.type === 'despesa' && (
                    <div>
                      <label className={labelCls}>
                        Limite mensal <span className="font-normal text-gray-400">(opcional)</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.budget}
                        onChange={(e) => setForm({ ...form, budget: e.target.value })}
                        className={inputCls}
                        placeholder="Ex.: 800"
                      />
                      <p className="text-xs text-gray-500 mt-1">Aparece no card &quot;Orçamento do Mês&quot; do painel.</p>
                    </div>
                  )}
                </>
              )}

              {aba === 'fornecedores' && (
                <>
                  <div>
                    <label className={labelCls}>
                      Ramo <span className="font-normal text-gray-400">(opcional)</span>
                    </label>
                    <input
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className={inputCls}
                      placeholder="Ex.: Supermercado"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Telefone</label>
                      <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} />
                    </div>
                    <div>
                      <label className={labelCls}>E-mail</label>
                      <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} />
                    </div>
                  </div>
                </>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalAberto(false)}
                  className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvando}
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {salvando ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Modal: excluir conta (precisa digitar a frase) */}
        {modalExcluir && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4">
            <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 space-y-4">
              <h3 className="text-lg font-semibold text-red-700">Excluir sua conta?</h3>
              <p className="text-sm text-gray-700">
                Todos os seus dados serão apagados <strong>para sempre</strong>. Se quiser guardar uma cópia, use antes o
                &quot;Exportar&quot; do Histórico.
              </p>
              <div>
                <label className={labelCls}>
                  Para confirmar, digite <strong>EXCLUIR MINHA CONTA</strong>
                </label>
                <input
                  value={textoConfirmacao}
                  onChange={(e) => setTextoConfirmacao(e.target.value)}
                  className={inputCls}
                  autoFocus
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => {
                    setModalExcluir(false);
                    setTextoConfirmacao('');
                  }}
                  className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  onClick={excluirConta}
                  disabled={textoConfirmacao !== 'EXCLUIR MINHA CONTA'}
                  className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-40"
                >
                  Excluir para sempre
                </button>
              </div>
            </div>
          </div>
        )}
      </Layout>
    </>
  );
}
