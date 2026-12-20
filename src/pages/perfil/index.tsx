import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import Head from 'next/head';
import Link from 'next/link';
import Layout from '@/components/Layout/Layout';
import { formatCurrency } from '@/lib/utils';
import { calcularPerfil, PerfilFinanceiro } from '@/lib/utils/perfilFinanceiro';

function iniciais(nome?: string | null) {
  if (!nome) return 'U';
  const p = nome.trim().split(' ');
  return (p.length > 1 ? p[0][0] + p[p.length - 1][0] : p[0][0]).toUpperCase();
}

function rotuloNota(n: number) {
  if (n >= 80) return { texto: 'Excelente', cor: 'text-green-600', anel: '#16a34a' };
  if (n >= 60) return { texto: 'Boa', cor: 'text-brand-700', anel: '#019e90' };
  if (n >= 40) return { texto: 'Regular', cor: 'text-yellow-600', anel: '#ca8a04' };
  return { texto: 'Precisa de atenção', cor: 'text-red-600', anel: '#e11d48' };
}

export default function Perfil() {
  const { data: session } = useSession();
  const [perfil, setPerfil] = useState<PerfilFinanceiro | null>(null);
  const [membroDesde, setMembroDesde] = useState<string | null>(null);
  const [totalMetas, setTotalMetas] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const carregar = async () => {
      try {
        const [tx, inv, me, metas] = await Promise.all([
          fetch('/api/transactions').then((r) => (r.ok ? r.json() : [])),
          fetch('/api/investments').then((r) => (r.ok ? r.json() : [])),
          fetch('/api/user/me').then((r) => (r.ok ? r.json() : null)),
          fetch('/api/goals').then((r) => (r.ok ? r.json() : [])),
        ]);
        setPerfil(calcularPerfil(tx, Array.isArray(inv) ? inv : []));
        setMembroDesde(me?.criadoEm || null);
        setTotalMetas(Array.isArray(metas) ? metas.length : 0);
      } finally {
        setLoading(false);
      }
    };
    carregar();
  }, []);

  if (loading || !perfil) {
    return (
      <Layout>
        <div className="flex h-96 items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-gray-200 border-t-blue-600"></div>
        </div>
      </Layout>
    );
  }

  const nota = rotuloNota(perfil.nota);
  const circ = 2 * Math.PI * 42;

  // Conquistas com regras reais (todas calculadas a partir dos dados)
  const conquistas = [
    { icone: '🎯', nome: 'Primeiro passo', desc: 'Registrou o primeiro lançamento', ok: perfil.totalLancamentos >= 1 },
    { icone: '📊', nome: 'Organizado', desc: 'Registrou 50 lançamentos', ok: perfil.totalLancamentos >= 50 },
    { icone: '📅', nome: 'Constante', desc: 'Registros em 6 meses diferentes', ok: perfil.mesesComRegistro >= 6 },
    { icone: '🟢', nome: 'No azul', desc: 'Gastou menos do que ganhou nos últimos 3 meses', ok: perfil.mesesNoAzul === 3 },
    { icone: '🐷', nome: 'Poupador', desc: 'Guardou 20% ou mais nos últimos 3 meses', ok: (perfil.taxaEconomia3m ?? -1) >= 20 },
    { icone: '📈', nome: 'Investidor', desc: 'Tem dinheiro investido', ok: perfil.patrimonioInvestido > 0 },
    { icone: '🏁', nome: 'Com objetivo', desc: 'Criou uma meta de economia', ok: totalMetas > 0 },
  ];
  const desbloqueadas = conquistas.filter((c) => c.ok).length;

  return (
    <>
      <Head>
        <title>Meu Perfil · Contafy</title>
      </Head>

      <Layout>
        <div className="space-y-6">
          {/* Cabeçalho + nota */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <section className="bg-white rounded-2xl shadow-lg p-6 flex items-center gap-5">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-2xl font-bold text-white">
                {iniciais(session?.user?.name)}
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-xl font-bold text-gray-900">{session?.user?.name}</h2>
                <p className="truncate text-sm text-gray-500">{session?.user?.email}</p>
                <p className="mt-1 text-xs text-gray-500">
                  {membroDesde
                    ? `Usando o Contafy desde ${new Date(membroDesde).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}`
                    : ''}
                </p>
                <Link href="/configuracoes?aba=conta" className="mt-2 inline-block text-sm font-medium text-blue-600 hover:underline">
                  Editar conta
                </Link>
              </div>
            </section>

            <section className="xl:col-span-2 bg-white rounded-2xl shadow-lg p-6 flex flex-col md:flex-row gap-6 md:items-center">
              <div className="relative h-28 w-28 shrink-0 self-center">
                <svg viewBox="0 0 100 100" className="h-28 w-28 -rotate-90">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="#e2e8f0" strokeWidth="9" />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    stroke={nota.anel}
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={circ * (1 - perfil.nota / 100)}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-bold text-gray-900">{perfil.nota}</span>
                  <span className="text-[11px] text-gray-500">de 100</span>
                </div>
              </div>
              <div className="flex-1">
                <p className="text-sm text-gray-500">Saúde financeira</p>
                <p className={`text-lg font-bold ${nota.cor}`}>{nota.texto}</p>
                <ul className="mt-3 space-y-1.5">
                  {perfil.criterios.map((c) => (
                    <li key={c.texto} className="flex items-center gap-2 text-sm">
                      <span className={c.pontos === c.maximo ? 'text-green-600' : c.pontos > 0 ? 'text-yellow-600' : 'text-gray-400'}>
                        {c.pontos === c.maximo ? '✔' : c.pontos > 0 ? '◐' : '○'}
                      </span>
                      <span className="text-gray-700 flex-1">{c.texto}</span>
                      <span className="text-xs text-gray-500 tabular">
                        {c.pontos}/{c.maximo}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>

          {/* Números dos últimos 3 meses */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 lg:gap-6">
            <div className="bg-white rounded-2xl shadow-lg p-5">
              <p className="text-sm font-medium text-gray-500">Quanto você guarda</p>
              <p
                className={`mt-2 text-2xl font-bold tabular ${
                  perfil.taxaEconomia3m === null ? 'text-gray-400' : perfil.taxaEconomia3m >= 0 ? 'text-green-600' : 'text-red-600'
                }`}
              >
                {perfil.taxaEconomia3m === null ? '—' : `${perfil.taxaEconomia3m.toLocaleString('pt-BR')}%`}
              </p>
              <p className="mt-1 text-xs text-gray-500">das receitas, nos últimos 3 meses</p>
            </div>
            <div className="bg-white rounded-2xl shadow-lg p-5">
              <p className="text-sm font-medium text-gray-500">Gasto médio por mês</p>
              <p className="mt-2 text-2xl font-bold text-gray-900 tabular">{formatCurrency(perfil.gastoMedioMensal)}</p>
              <p className="mt-1 text-xs text-gray-500">média dos últimos 3 meses</p>
            </div>
            <div className="bg-white rounded-2xl shadow-lg p-5">
              <p className="text-sm font-medium text-gray-500">Investido</p>
              <p className="mt-2 text-2xl font-bold text-gray-900 tabular">{formatCurrency(perfil.patrimonioInvestido)}</p>
              <p className="mt-1 text-xs text-gray-500">aplicado + rendimentos</p>
            </div>
            <div className="bg-white rounded-2xl shadow-lg p-5">
              <p className="text-sm font-medium text-gray-500">Lançamentos</p>
              <p className="mt-2 text-2xl font-bold text-gray-900 tabular">{perfil.totalLancamentos}</p>
              <p className="mt-1 text-xs text-gray-500">em {perfil.mesesComRegistro} {perfil.mesesComRegistro === 1 ? 'mês' : 'meses'}</p>
            </div>
          </div>

          {/* Destaques dos últimos 12 meses */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white rounded-2xl shadow-lg p-5">
              <p className="text-sm font-medium text-gray-500">Maior despesa (últimos 12 meses)</p>
              {perfil.maiorDespesa ? (
                <div className="mt-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-gray-800">{perfil.maiorDespesa.nome}</p>
                    <p className="text-xs text-gray-500">{perfil.maiorDespesa.data.toLocaleDateString('pt-BR')}</p>
                  </div>
                  <p className="text-xl font-bold text-red-600 tabular">{formatCurrency(perfil.maiorDespesa.valor)}</p>
                </div>
              ) : (
                <p className="mt-3 text-sm text-gray-500">Nenhuma despesa no período.</p>
              )}
            </section>
            <section className="bg-white rounded-2xl shadow-lg p-5">
              <p className="text-sm font-medium text-gray-500">Onde você mais gasta (últimos 12 meses)</p>
              {perfil.categoriaMaisGasta ? (
                <div className="mt-3 flex items-center justify-between gap-4">
                  <p className="truncate font-semibold text-gray-800">
                    {perfil.categoriaMaisGasta.icone} {perfil.categoriaMaisGasta.nome}
                  </p>
                  <p className="text-xl font-bold text-gray-900 tabular">{formatCurrency(perfil.categoriaMaisGasta.valor)}</p>
                </div>
              ) : (
                <p className="mt-3 text-sm text-gray-500">Nenhuma despesa no período.</p>
              )}
            </section>
          </div>

          {/* Conquistas */}
          <section className="bg-white rounded-2xl shadow-lg p-6">
            <div className="flex items-baseline justify-between mb-4">
              <h3 className="text-base font-semibold text-gray-800">Conquistas</h3>
              <span className="text-sm text-gray-500">
                {desbloqueadas} de {conquistas.length}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-7 gap-3">
              {conquistas.map((c) => (
                <div
                  key={c.nome}
                  title={c.desc}
                  className={`rounded-xl border p-3 text-center ${c.ok ? 'border-blue-200 bg-blue-50' : 'border-gray-200 opacity-50 grayscale'}`}
                >
                  <div className="text-2xl">{c.icone}</div>
                  <p className="mt-1 text-sm font-semibold text-gray-800">{c.nome}</p>
                  <p className="text-[11px] leading-tight text-gray-500">{c.desc}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </Layout>
    </>
  );
}
