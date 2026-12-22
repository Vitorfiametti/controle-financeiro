import { useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import toast from 'react-hot-toast';
import Layout from '@/components/Layout/Layout';
import { formatCurrency } from '@/lib/utils';
import { usePrivacy } from '@/context/PrivacyContext';

type Tipo = 'corrente' | 'poupanca' | 'carteira' | 'cartao';

interface Fatura {
  ref: string;
  fechamento: string;
  vencimento: string;
  total: number;
  pago: number;
  status: 'aberta' | 'fechada' | 'paga' | 'vencida';
}

interface Conta {
  _id: string;
  name: string;
  type: Tipo;
  color: string;
  initialBalance: number;
  creditLimit: number;
  closingDay: number | null;
  dueDay: number | null;
  archived: boolean;
  saldo?: number;
  faturas?: Fatura[];
  faturaAtual?: Fatura;
  aPagar?: Fatura | null;
  limiteUsado?: number;
  limiteDisponivel?: number;
}

interface Transferencia {
  _id: string;
  from: { _id: string; name: string } | null;
  to: { _id: string; name: string; type: Tipo } | null;
  amount: number;
  date: string;
  description: string;
  faturaRef: string | null;
}

const TIPOS: { id: Tipo; label: string; icone: string }[] = [
  { id: 'corrente', label: 'Conta corrente', icone: '🏦' },
  { id: 'poupanca', label: 'Poupança', icone: '🐷' },
  { id: 'carteira', label: 'Carteira', icone: '👛' },
  { id: 'cartao', label: 'Cartão de crédito', icone: '💳' },
];
const CORES = ['#019e90', '#6366f1', '#8b5cf6', '#ec4899', '#f97316', '#eab308', '#22c55e', '#0ea5e9', '#64748b'];

const iconeTipo = (t: Tipo) => TIPOS.find((x) => x.id === t)?.icone || '🏦';
const hojeISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const nomeFatura = (ref: string) => {
  const [a, m] = ref.split('-').map(Number);
  const s = new Date(a, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const dataCurta = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '');

const STATUS: Record<Fatura['status'], { label: string; cls: string }> = {
  aberta: { label: 'Aberta', cls: 'bg-blue-50 text-blue-700' },
  fechada: { label: 'Fechada', cls: 'bg-yellow-50 text-yellow-700' },
  paga: { label: 'Paga', cls: 'bg-green-50 text-green-700' },
  vencida: { label: 'Vencida', cls: 'bg-red-50 text-red-700' },
};

const labelCls = 'block text-sm font-medium text-gray-700 mb-1.5';
const inputCls = 'w-full px-3.5 py-2.5 border-2 border-gray-300 rounded-xl bg-white';

export default function ContasECartoes() {
  usePrivacy();
  const [contas, setContas] = useState<Conta[]>([]);
  const [transferencias, setTransferencias] = useState<Transferencia[]>([]);
  const [loading, setLoading] = useState(true);
  const [mostrarArquivadas, setMostrarArquivadas] = useState(false);
  const [faturasAbertas, setFaturasAbertas] = useState<string | null>(null);

  // Modais
  const [modalConta, setModalConta] = useState<null | { editando: Conta | null }>(null);
  const [formConta, setFormConta] = useState({ name: '', type: 'corrente' as Tipo, color: CORES[0], initialBalance: '', creditLimit: '', closingDay: '', dueDay: '' });
  const [modalTransf, setModalTransf] = useState<null | { cartao?: Conta; fatura?: Fatura }>(null);
  const [formTransf, setFormTransf] = useState({ from: '', to: '', amount: '', date: hojeISO(), description: '', faturaRef: '' });
  const [salvando, setSalvando] = useState(false);

  const carregar = async () => {
    try {
      const [c, t] = await Promise.all([
        fetch('/api/accounts').then((r) => (r.ok ? r.json() : [])),
        fetch('/api/transfers').then((r) => (r.ok ? r.json() : [])),
      ]);
      setContas(c);
      setTransferencias(t);
    } catch {
      toast.error('Erro ao carregar contas');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    carregar();
  }, []);

  const ativas = contas.filter((c) => !c.archived);
  const visiveis = mostrarArquivadas ? contas : ativas;
  const contasNormais = visiveis.filter((c) => c.type !== 'cartao');
  const cartoes = visiveis.filter((c) => c.type === 'cartao');
  const contasOrigem = ativas.filter((c) => c.type !== 'cartao');

  const totalEmContas = ativas.filter((c) => c.type !== 'cartao').reduce((s, c) => s + (c.saldo || 0), 0);
  const totalFaturasAPagar = ativas
    .filter((c) => c.type === 'cartao' && c.aPagar)
    .reduce((s, c) => s + Math.max((c.aPagar!.total || 0) - (c.aPagar!.pago || 0), 0), 0);
  const totalFaturaAtual = ativas.filter((c) => c.type === 'cartao').reduce((s, c) => s + (c.faturaAtual?.total || 0), 0);
  const limiteDisponivel = ativas.filter((c) => c.type === 'cartao').reduce((s, c) => s + (c.limiteDisponivel || 0), 0);

  // ===== Conta: criar/editar =====
  const abrirConta = (editando: Conta | null) => {
    setFormConta(
      editando
        ? {
            name: editando.name,
            type: editando.type,
            color: editando.color || CORES[0],
            initialBalance: String(editando.initialBalance || ''),
            creditLimit: String(editando.creditLimit || ''),
            closingDay: String(editando.closingDay || ''),
            dueDay: String(editando.dueDay || ''),
          }
        : { name: '', type: 'corrente', color: CORES[contas.length % CORES.length], initialBalance: '', creditLimit: '', closingDay: '', dueDay: '' }
    );
    setModalConta({ editando });
  };

  const salvarConta = async (e: React.FormEvent) => {
    e.preventDefault();
    const editando = modalConta?.editando;
    const body: any = { name: formConta.name, type: formConta.type, color: formConta.color };
    if (formConta.type === 'cartao') {
      body.creditLimit = formConta.creditLimit || 0;
      body.closingDay = formConta.closingDay;
      body.dueDay = formConta.dueDay;
    } else {
      body.initialBalance = formConta.initialBalance || 0;
    }
    setSalvando(true);
    try {
      const r = await fetch(editando ? `/api/accounts?id=${editando._id}` : '/api/accounts', {
        method: editando ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || 'Erro ao salvar');
      toast.success(editando ? 'Conta atualizada' : formConta.type === 'cartao' ? 'Cartão criado' : 'Conta criada');
      setModalConta(null);
      carregar();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSalvando(false);
    }
  };

  const arquivar = async (c: Conta) => {
    const r = await fetch(`/api/accounts?id=${c._id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ archived: !c.archived }),
    });
    if (r.ok) {
      toast.success(c.archived ? 'Conta reativada' : 'Conta arquivada');
      carregar();
    }
  };

  const excluir = async (c: Conta) => {
    if (!confirm(`Excluir "${c.name}"?`)) return;
    const r = await fetch(`/api/accounts?id=${c._id}`, { method: 'DELETE' });
    const d = await r.json().catch(() => ({}));
    if (r.ok) {
      toast.success('Conta excluída');
      carregar();
    } else toast.error(d.message || 'Erro ao excluir', { duration: 6000 });
  };

  // ===== Transferir / pagar fatura =====
  const abrirTransferencia = (cartao?: Conta, fatura?: Fatura) => {
    const restante = fatura ? Math.max(fatura.total - fatura.pago, 0) : 0;
    setFormTransf({
      from: contasOrigem[0]?._id || '',
      to: cartao?._id || contasOrigem[1]?._id || '',
      amount: fatura ? restante.toFixed(2) : '',
      date: hojeISO(),
      description: fatura ? `Pagamento da fatura de ${nomeFatura(fatura.ref)}` : '',
      faturaRef: fatura?.ref || '',
    });
    setModalTransf({ cartao, fatura });
  };

  const salvarTransferencia = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    try {
      const r = await fetch('/api/transfers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formTransf, faturaRef: formTransf.faturaRef || null }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || 'Erro ao salvar');
      toast.success(modalTransf?.fatura ? 'Pagamento da fatura registrado' : 'Transferência registrada');
      setModalTransf(null);
      carregar();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSalvando(false);
    }
  };

  const excluirTransferencia = async (t: Transferencia) => {
    if (!confirm('Excluir esta transferência?')) return;
    const r = await fetch(`/api/transfers?id=${t._id}`, { method: 'DELETE' });
    if (r.ok) {
      toast.success('Transferência excluída');
      carregar();
    }
  };

  const faturasDoCartao = useMemo(() => {
    const c = contas.find((x) => x._id === faturasAbertas);
    return c?.faturas ? [...c.faturas].reverse() : [];
  }, [contas, faturasAbertas]);

  const MenuConta = ({ c }: { c: Conta }) => (
    <div className="flex gap-1 text-xs font-medium">
      <button onClick={() => abrirConta(c)} className="rounded-md px-2 py-1 text-gray-500 hover:bg-gray-100 hover:text-blue-600">
        Editar
      </button>
      <button onClick={() => arquivar(c)} className="rounded-md px-2 py-1 text-gray-500 hover:bg-gray-100 hover:text-gray-800">
        {c.archived ? 'Reativar' : 'Arquivar'}
      </button>
      <button onClick={() => excluir(c)} className="rounded-md px-2 py-1 text-gray-500 hover:bg-gray-100 hover:text-red-600">
        Excluir
      </button>
    </div>
  );

  return (
    <>
      <Head>
        <title>Contas e cartões · Contafy</title>
      </Head>

      <Layout>
        <div className="space-y-6">
          {/* Resumo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 lg:gap-6">
            <div className="bg-white rounded-2xl shadow-lg p-5">
              <p className="text-sm font-medium text-gray-500">Saldo em contas</p>
              <p className={`mt-2 text-2xl font-bold tabular ${totalEmContas < 0 ? 'text-red-600' : 'text-gray-900'}`}>{formatCurrency(totalEmContas)}</p>
              <p className="mt-1 text-xs text-gray-500">corrente, poupança e carteira</p>
            </div>
            <div className="bg-white rounded-2xl shadow-lg p-5">
              <p className="text-sm font-medium text-gray-500">Faturas a pagar</p>
              <p className={`mt-2 text-2xl font-bold tabular ${totalFaturasAPagar > 0 ? 'text-red-600' : 'text-gray-900'}`}>
                {formatCurrency(totalFaturasAPagar)}
              </p>
              <p className="mt-1 text-xs text-gray-500">faturas já fechadas</p>
            </div>
            <div className="bg-white rounded-2xl shadow-lg p-5">
              <p className="text-sm font-medium text-gray-500">Faturas em aberto</p>
              <p className="mt-2 text-2xl font-bold text-gray-900 tabular">{formatCurrency(totalFaturaAtual)}</p>
              <p className="mt-1 text-xs text-gray-500">gastos do ciclo atual</p>
            </div>
            <div className="bg-white rounded-2xl shadow-lg p-5">
              <p className="text-sm font-medium text-gray-500">Limite disponível</p>
              <p className="mt-2 text-2xl font-bold text-gray-900 tabular">{formatCurrency(limiteDisponivel)}</p>
              <p className="mt-1 text-xs text-gray-500">somando todos os cartões</p>
            </div>
          </div>

          {/* Ações */}
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => abrirConta(null)} className="rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700">
              + Nova conta ou cartão
            </button>
            <button
              onClick={() => abrirTransferencia()}
              disabled={contasOrigem.length === 0 || ativas.length < 2}
              className="rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              title={ativas.length < 2 ? 'Cadastre pelo menos duas contas' : ''}
            >
              ⇄ Transferir entre contas
            </button>
            {contas.some((c) => c.archived) && (
              <label className="ml-auto flex items-center gap-2 text-sm text-gray-600">
                <input type="checkbox" checked={mostrarArquivadas} onChange={(e) => setMostrarArquivadas(e.target.checked)} />
                Mostrar arquivadas
              </label>
            )}
          </div>

          {loading ? (
            <p className="text-sm text-gray-500">Carregando...</p>
          ) : contas.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-lg p-10 text-center">
              <p className="text-4xl mb-2">🏦</p>
              <p className="font-semibold text-gray-800">Cadastre suas contas e cartões</p>
              <p className="mt-1 text-sm text-gray-500 max-w-lg mx-auto">
                Assim você vê o saldo de cada conta, acompanha a fatura do cartão (com fechamento e vencimento) e registra
                transferências. Depois, é só escolher a conta ao fazer um lançamento.
              </p>
              <button onClick={() => abrirConta(null)} className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
                Cadastrar primeira conta
              </button>
            </div>
          ) : (
            <>
              {/* Contas */}
              {contasNormais.length > 0 && (
                <section>
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-500 mb-3">Contas</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 lg:gap-6">
                    {contasNormais.map((c) => (
                      <div key={c._id} className={`bg-white rounded-2xl shadow-lg p-5 ${c.archived ? 'opacity-60' : ''}`} style={{ borderTop: `4px solid ${c.color}` }}>
                        <div className="flex items-start gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-xl">{iconeTipo(c.type)}</span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-gray-800">{c.name}</p>
                            <p className="text-xs text-gray-500">
                              {TIPOS.find((t) => t.id === c.type)?.label}
                              {c.archived && ' · arquivada'}
                            </p>
                          </div>
                        </div>
                        <p className={`mt-4 text-2xl font-bold tabular ${(c.saldo || 0) < 0 ? 'text-red-600' : 'text-gray-900'}`}>{formatCurrency(c.saldo || 0)}</p>
                        <p className="text-xs text-gray-500">saldo até hoje</p>
                        <div className="mt-3 border-t border-gray-100 pt-2">
                          <MenuConta c={c} />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Cartões */}
              {cartoes.length > 0 && (
                <section>
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-500 mb-3">Cartões de crédito</h3>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">
                    {cartoes.map((c) => {
                      const atual = c.faturaAtual;
                      const usoPct = c.creditLimit > 0 ? Math.min(100, ((c.limiteUsado || 0) / c.creditLimit) * 100) : 0;
                      return (
                        <div key={c._id} className={`bg-white rounded-2xl shadow-lg overflow-hidden ${c.archived ? 'opacity-60' : ''}`}>
                          {/* "Cartão" colorido */}
                          <div className="p-5 text-white" style={{ background: `linear-gradient(135deg, ${c.color}, #0f172a)` }}>
                            <div className="flex items-center justify-between">
                              <p className="font-semibold">{c.name}</p>
                              <span className="text-xl">💳</span>
                            </div>
                            <p className="mt-4 text-xs uppercase tracking-wide text-white/70">Fatura atual · {atual ? nomeFatura(atual.ref) : '—'}</p>
                            <p className="text-3xl font-bold tabular">{formatCurrency(atual?.total || 0)}</p>
                            <p className="mt-1 text-xs text-white/80">
                              Fecha dia {c.closingDay} · vence dia {c.dueDay}
                            </p>
                          </div>

                          <div className="p-5 space-y-4">
                            {c.aPagar && (
                              <div className={`flex flex-wrap items-center gap-3 rounded-xl p-3 ${c.aPagar.status === 'vencida' ? 'bg-red-50' : 'bg-yellow-50'}`}>
                                <div className="flex-1 min-w-0">
                                  <p className={`text-sm font-semibold ${c.aPagar.status === 'vencida' ? 'text-red-700' : 'text-yellow-800'}`}>
                                    {c.aPagar.status === 'vencida' ? '⚠️ Fatura vencida' : 'Fatura fechada'}: {nomeFatura(c.aPagar.ref)}
                                  </p>
                                  <p className="text-xs text-gray-600">
                                    {formatCurrency(Math.max(c.aPagar.total - c.aPagar.pago, 0))} a pagar · vence {dataCurta(c.aPagar.vencimento)}
                                  </p>
                                </div>
                                <button
                                  onClick={() => abrirTransferencia(c, c.aPagar!)}
                                  disabled={contasOrigem.length === 0}
                                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                                >
                                  Pagar fatura
                                </button>
                              </div>
                            )}

                            {c.creditLimit > 0 && (
                              <div>
                                <div className="flex justify-between text-sm mb-1">
                                  <span className="text-gray-500">Limite usado</span>
                                  <span className="text-gray-700 tabular">
                                    {formatCurrency(c.limiteUsado || 0)} de {formatCurrency(c.creditLimit)}
                                  </span>
                                </div>
                                <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                                  <div
                                    className={`h-2 rounded-full ${usoPct >= 90 ? 'bg-red-500' : usoPct >= 70 ? 'bg-yellow-500' : 'bg-blue-600'}`}
                                    style={{ width: `${usoPct}%` }}
                                  />
                                </div>
                                <p className="mt-1 text-xs text-gray-500">Disponível: {formatCurrency(c.limiteDisponivel || 0)} (já conta as parcelas futuras)</p>
                              </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-2">
                              <button
                                onClick={() => setFaturasAbertas(faturasAbertas === c._id ? null : c._id)}
                                className="text-sm font-medium text-blue-600 hover:underline"
                              >
                                {faturasAbertas === c._id ? 'Esconder faturas' : 'Ver faturas'}
                              </button>
                              <MenuConta c={c} />
                            </div>

                            {faturasAbertas === c._id && (
                              <ul className="rounded-xl border border-gray-200">
                                {faturasDoCartao.map((f) => (
                                  <li key={f.ref} className="flex flex-wrap items-center gap-3 border-b border-gray-100 last:border-0 px-3 py-2.5">
                                    <div className="min-w-0 flex-1">
                                      <p className="text-sm font-medium text-gray-800">{nomeFatura(f.ref)}</p>
                                      <p className="text-xs text-gray-500">
                                        Fecha {dataCurta(f.fechamento)} · vence {dataCurta(f.vencimento)}
                                        {f.pago > 0 && ` · pago ${formatCurrency(f.pago)}`}
                                      </p>
                                    </div>
                                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS[f.status].cls}`}>{STATUS[f.status].label}</span>
                                    <span className="w-28 text-right text-sm font-semibold text-gray-900 tabular">{formatCurrency(f.total)}</span>
                                    {(f.status === 'fechada' || f.status === 'vencida' || f.status === 'aberta') && f.total - f.pago > 0.005 && (
                                      <button onClick={() => abrirTransferencia(c, f)} className="text-xs font-medium text-blue-600 hover:underline">
                                        Pagar
                                      </button>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Transferências */}
              <section className="bg-white rounded-2xl shadow-lg">
                <h3 className="px-5 py-4 border-b border-gray-200 text-base font-semibold text-gray-800">Transferências e pagamentos de fatura</h3>
                {transferencias.length === 0 ? (
                  <p className="p-6 text-sm text-gray-500">Nenhuma transferência ainda.</p>
                ) : (
                  <ul>
                    {transferencias.slice(0, 15).map((t) => (
                      <li key={t._id} className="flex flex-wrap items-center gap-3 border-b border-gray-100 last:border-0 px-5 py-3">
                        <span className="text-lg">{t.faturaRef ? '🧾' : '⇄'}</span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-gray-800">
                            {t.from?.name || '?'} → {t.to?.name || '?'}
                          </p>
                          <p className="truncate text-xs text-gray-500">
                            {new Date(t.date).toLocaleDateString('pt-BR')}
                            {t.description && ` · ${t.description}`}
                          </p>
                        </div>
                        <span className="text-sm font-semibold text-gray-900 tabular">{formatCurrency(t.amount)}</span>
                        <button onClick={() => excluirTransferencia(t)} className="text-xs font-medium text-gray-400 hover:text-red-600">
                          Excluir
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <p className="text-xs text-gray-500">
                Dica: ao fazer um lançamento, escolha a conta ou o cartão. Lançamentos antigos sem conta continuam valendo no
                painel, só não entram no saldo de nenhuma conta específica.
              </p>
            </>
          )}
        </div>

        {/* Modal: conta / cartão */}
        {modalConta && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4" onClick={() => setModalConta(null)}>
            <form onSubmit={salvarConta} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg bg-white rounded-2xl shadow-2xl p-6 space-y-4">
              <h3 className="text-lg font-semibold text-gray-800">{modalConta.editando ? 'Editar' : 'Nova conta ou cartão'}</h3>

              {!modalConta.editando && (
                <div className="grid grid-cols-2 gap-2">
                  {TIPOS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setFormConta({ ...formConta, type: t.id })}
                      className={`rounded-xl border-2 px-3 py-2.5 text-left text-sm font-semibold ${
                        formConta.type === t.id ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-700'
                      }`}
                    >
                      {t.icone} {t.label}
                    </button>
                  ))}
                </div>
              )}

              <div>
                <label className={labelCls}>Nome</label>
                <input
                  autoFocus
                  required
                  maxLength={40}
                  value={formConta.name}
                  onChange={(e) => setFormConta({ ...formConta, name: e.target.value })}
                  className={inputCls}
                  placeholder={formConta.type === 'cartao' ? 'Ex.: Nubank, Inter Gold' : 'Ex.: Nubank, Caixa, Carteira'}
                />
              </div>

              {formConta.type === 'cartao' ? (
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className={labelCls}>Limite</label>
                    <input type="number" min="0" step="0.01" value={formConta.creditLimit} onChange={(e) => setFormConta({ ...formConta, creditLimit: e.target.value })} className={inputCls} placeholder="0,00" />
                  </div>
                  <div>
                    <label className={labelCls}>Fecha dia</label>
                    <input type="number" min="1" max="31" required value={formConta.closingDay} onChange={(e) => setFormConta({ ...formConta, closingDay: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Vence dia</label>
                    <input type="number" min="1" max="31" required value={formConta.dueDay} onChange={(e) => setFormConta({ ...formConta, dueDay: e.target.value })} className={inputCls} />
                  </div>
                  <p className="col-span-3 text-xs text-gray-500">
                    Compras até o dia do fechamento entram na fatura do mês. Depois dele, vão para a próxima.
                  </p>
                </div>
              ) : (
                <div>
                  <label className={labelCls}>Saldo atual da conta</label>
                  <input type="number" step="0.01" value={formConta.initialBalance} onChange={(e) => setFormConta({ ...formConta, initialBalance: e.target.value })} className={inputCls} placeholder="0,00" />
                  <p className="mt-1 text-xs text-gray-500">Quanto tem na conta antes dos lançamentos que você registrar nela.</p>
                </div>
              )}

              <div>
                <label className={labelCls}>Cor</label>
                <div className="flex flex-wrap gap-2">
                  {CORES.map((cor) => (
                    <button
                      key={cor}
                      type="button"
                      onClick={() => setFormConta({ ...formConta, color: cor })}
                      className={`h-7 w-7 rounded-full ${formConta.color === cor ? 'ring-2 ring-offset-2 ring-gray-400' : ''}`}
                      style={{ backgroundColor: cor }}
                      aria-label={`Cor ${cor}`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalConta(null)} className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50">
                  Cancelar
                </button>
                <button type="submit" disabled={salvando} className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
                  {salvando ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Modal: transferência / pagamento de fatura */}
        {modalTransf && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4" onClick={() => setModalTransf(null)}>
            <form onSubmit={salvarTransferencia} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg bg-white rounded-2xl shadow-2xl p-6 space-y-4">
              <h3 className="text-lg font-semibold text-gray-800">
                {modalTransf.fatura ? `Pagar fatura de ${nomeFatura(modalTransf.fatura.ref)}` : 'Transferir entre contas'}
              </h3>
              {modalTransf.fatura && (
                <p className="text-sm text-gray-600 -mt-2">
                  {modalTransf.cartao?.name}: total {formatCurrency(modalTransf.fatura.total)}
                  {modalTransf.fatura.pago > 0 && `, já pago ${formatCurrency(modalTransf.fatura.pago)}`}. Você pode pagar só uma parte.
                </p>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Sai de</label>
                  <select required value={formTransf.from} onChange={(e) => setFormTransf({ ...formTransf, from: e.target.value })} className={inputCls}>
                    <option value="">Selecione</option>
                    {contasOrigem.map((c) => (
                      <option key={c._id} value={c._id}>
                        {iconeTipo(c.type)} {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Vai para</label>
                  <select
                    required
                    disabled={Boolean(modalTransf.fatura)}
                    value={formTransf.to}
                    onChange={(e) => setFormTransf({ ...formTransf, to: e.target.value })}
                    className={inputCls}
                  >
                    <option value="">Selecione</option>
                    {ativas
                      .filter((c) => c._id !== formTransf.from)
                      .map((c) => (
                        <option key={c._id} value={c._id}>
                          {iconeTipo(c.type)} {c.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Valor</label>
                  <input type="number" min="0.01" step="0.01" required value={formTransf.amount} onChange={(e) => setFormTransf({ ...formTransf, amount: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Data</label>
                  <input type="date" required value={formTransf.date} onChange={(e) => setFormTransf({ ...formTransf, date: e.target.value })} className={inputCls} />
                </div>
              </div>
              <div>
                <label className={labelCls}>
                  Descrição <span className="font-normal text-gray-400">(opcional)</span>
                </label>
                <input value={formTransf.description} onChange={(e) => setFormTransf({ ...formTransf, description: e.target.value })} className={inputCls} maxLength={200} />
              </div>
              <p className="text-xs text-gray-500">Transferências não contam como receita nem despesa: o dinheiro só muda de lugar.</p>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalTransf(null)} className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50">
                  Cancelar
                </button>
                <button type="submit" disabled={salvando} className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
                  {salvando ? 'Salvando...' : modalTransf.fatura ? 'Registrar pagamento' : 'Transferir'}
                </button>
              </div>
            </form>
          </div>
        )}
      </Layout>
    </>
  );
}
