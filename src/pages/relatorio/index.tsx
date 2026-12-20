import { useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import Layout from '@/components/Layout/Layout';
import { formatCurrency } from '@/lib/utils';
import { relatorioDoMes } from '@/lib/utils/relatorioMensal';

/** Seta e cor da variação. Em despesas, subir é ruim (vermelho); em receitas, é bom. */
function Variacao({ valor, inverter = false, curto = false }: { valor: number | null; inverter?: boolean; curto?: boolean }) {
  if (valor === null) return <span className="text-xs text-gray-400">{curto ? 'novo' : 'sem comparação'}</span>;
  if (valor === 0) return <span className="text-xs text-gray-500">{curto ? '=' : 'igual ao mês anterior'}</span>;
  const bom = inverter ? valor < 0 : valor > 0;
  return (
    <span className={`text-xs font-semibold ${bom ? 'text-green-600' : 'text-red-600'}`}>
      {valor > 0 ? '▲' : '▼'} {Math.abs(valor).toLocaleString('pt-BR')}%{curto ? '' : ' vs. mês anterior'}
    </span>
  );
}

export default function Relatorio() {
  const hoje = new Date();
  const [ano, setAno] = useState(hoje.getFullYear());
  const [mes, setMes] = useState(hoje.getMonth());
  const [transacoes, setTransacoes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/transactions')
      .then((r) => (r.ok ? r.json() : []))
      .then(setTransacoes)
      .finally(() => setLoading(false));
  }, []);

  const r = useMemo(() => relatorioDoMes(transacoes, ano, mes), [transacoes, ano, mes]);

  const nomeMesBruto = new Date(ano, mes, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const nomeMes = nomeMesBruto.charAt(0).toUpperCase() + nomeMesBruto.slice(1); // "Dezembro de 2026"
  const nomeMesAnterior = new Date(ano, mes - 1, 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
  const ehMesAtual = ano === hoje.getFullYear() && mes === hoje.getMonth();

  const mudarMes = (delta: number) => {
    const d = new Date(ano, mes + delta, 1);
    setAno(d.getFullYear());
    setMes(d.getMonth());
  };

  const maiorCategoria = Math.max(...r.categorias.map((c) => Math.max(c.atual, c.anterior)), 1);

  return (
    <>
      <Head>
        <title>Relatório de {nomeMes} · Contafy</title>
      </Head>

      <Layout>
        <div className="space-y-6">
          {/* Seletor de mês */}
          <div className="bg-white rounded-2xl shadow-lg px-4 py-3 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 no-print">
              <button
                onClick={() => mudarMes(-1)}
                className="rounded-lg border border-gray-200 px-3 py-1.5 text-gray-600 hover:bg-gray-50"
                aria-label="Mês anterior"
              >
                ←
              </button>
              <button
                onClick={() => mudarMes(1)}
                disabled={ehMesAtual}
                className="rounded-lg border border-gray-200 px-3 py-1.5 text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                aria-label="Próximo mês"
              >
                →
              </button>
            </div>
            <h2 className="text-lg font-bold text-gray-900">{nomeMes}</h2>
            {ehMesAtual && <span className="rounded-full bg-yellow-50 px-2.5 py-0.5 text-xs font-semibold text-yellow-700">mês em andamento</span>}
            <button
              onClick={() => window.print()}
              className="no-print ml-auto rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              title="Abre a janela de impressão: escolha 'Salvar como PDF'"
            >
              ⬇️ Salvar em PDF
            </button>
          </div>

          {loading ? (
            <p className="text-sm text-gray-500">Carregando...</p>
          ) : (
            <>
              {/* Destaques em texto */}
              <section className="bg-white rounded-2xl shadow-lg p-5">
                <h3 className="text-base font-semibold text-gray-800 mb-3">Resumo</h3>
                <ul className="space-y-1.5">
                  {r.destaques.map((d) => (
                    <li key={d} className="flex gap-2 text-sm text-gray-700">
                      <span className="text-blue-600">•</span>
                      {d}
                    </li>
                  ))}
                </ul>
              </section>

              {/* Números principais */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 lg:gap-6">
                <div className="bg-white rounded-2xl shadow-lg p-5">
                  <p className="text-sm font-medium text-gray-500">Receitas</p>
                  <p className="mt-2 text-2xl font-bold text-green-600 tabular">{formatCurrency(r.receitas)}</p>
                  <Variacao valor={r.variacaoReceitas} />
                </div>
                <div className="bg-white rounded-2xl shadow-lg p-5">
                  <p className="text-sm font-medium text-gray-500">Despesas</p>
                  <p className="mt-2 text-2xl font-bold text-red-600 tabular">{formatCurrency(r.despesas)}</p>
                  <Variacao valor={r.variacaoDespesas} inverter />
                </div>
                <div className="bg-white rounded-2xl shadow-lg p-5">
                  <p className="text-sm font-medium text-gray-500">Resultado do mês</p>
                  <p className={`mt-2 text-2xl font-bold tabular ${r.saldo < 0 ? 'text-red-600' : 'text-gray-900'}`}>
                    {formatCurrency(r.saldo)}
                  </p>
                  <span className="text-xs text-gray-500">
                    {nomeMesAnterior}: {formatCurrency(r.saldoAnterior)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
                {/* Despesas por categoria */}
                <section className="xl:col-span-2 bg-white rounded-2xl shadow-lg">
                  <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
                    <h3 className="text-base font-semibold text-gray-800">Despesas por categoria</h3>
                    <div className="flex items-center gap-3 text-xs text-gray-500">
                      <span className="flex items-center gap-1.5">
                        <span className="h-2 w-4 rounded-full bg-blue-600" /> {nomeMes.split(' ')[0]}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="h-2 w-4 rounded-full bg-gray-300" /> {nomeMesAnterior}
                      </span>
                    </div>
                  </div>
                  {r.categorias.length === 0 ? (
                    <p className="p-6 text-sm text-gray-500">Sem despesas para comparar.</p>
                  ) : (
                    <ul>
                      {r.categorias.map((c) => (
                        <li key={c.nome} className="px-5 py-3 border-b border-gray-100 last:border-0">
                          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                            <span className="font-medium text-gray-800">
                              {c.icone} {c.nome}
                            </span>
                            <span className="text-xs text-gray-500">{c.participacao.toLocaleString('pt-BR')}% do mês</span>
                            <span className="ml-auto font-semibold text-gray-900 tabular">{formatCurrency(c.atual)}</span>
                            <span className="w-16 text-right">
                              <Variacao valor={c.variacao} inverter curto />
                            </span>
                          </div>
                          <div className="mt-2 space-y-1">
                            <div className="h-2 rounded-full bg-gray-100">
                              <div className="h-2 rounded-full bg-blue-600" style={{ width: `${(c.atual / maiorCategoria) * 100}%` }} />
                            </div>
                            <div className="h-1.5 rounded-full bg-gray-100">
                              <div className="h-1.5 rounded-full bg-gray-300" style={{ width: `${(c.anterior / maiorCategoria) * 100}%` }} />
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {/* Maiores despesas */}
                <section className="bg-white rounded-2xl shadow-lg">
                  <h3 className="px-5 py-4 border-b border-gray-200 text-base font-semibold text-gray-800">Maiores despesas</h3>
                  {r.maioresDespesas.length === 0 ? (
                    <p className="p-6 text-sm text-gray-500">Nenhuma despesa no mês.</p>
                  ) : (
                    <ol>
                      {r.maioresDespesas.map((d, i) => (
                        <li key={i} className="flex items-center gap-3 px-5 py-3 border-b border-gray-100 last:border-0">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-bold text-gray-600">
                            {i + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-gray-800">{d.nome}</p>
                            <p className="text-xs text-gray-500">
                              {d.categoria} · {d.data.toLocaleDateString('pt-BR')}
                            </p>
                          </div>
                          <span className="text-sm font-semibold text-red-600 tabular">{formatCurrency(d.valor)}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              </div>

              <p className="text-xs text-gray-500">
                {r.quantidade} lançamentos no mês. Transferências automáticas para investimentos não entram nas despesas.
              </p>
            </>
          )}
        </div>
      </Layout>
    </>
  );
}
