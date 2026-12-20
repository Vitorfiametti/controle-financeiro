import { useState, useMemo } from 'react';
import Layout from '@/components/Layout/Layout';
import BalanceCards from '@/components/Dashboard/BalanceCards';
import EvolucaoPatrimonial from '@/components/Dashboard/EvolucaoPatrimonial';
import ProjecoesFinanceiras from '@/components/Dashboard/ProjecoesFinanceiras';
import DonutChart from '@/components/Dashboard/DonutChart';
import ReceitasDespesasChart from '@/components/Dashboard/ReceitasDespesasChart';
import FornecedorChart from '@/components/Dashboard/FornecedorChart';
import { useTransactions, useInvestments } from '@/hooks';
import {
  calculateReceitas,
  calculateDespesas,
  calculateSaldoAtual,
  calculatePatrimonioTotal,
  getFirstDayOfMonth,
  getLastDayOfMonth,
} from '@/lib/utils';
import OrcamentoCategorias from '@/components/Dashboard/OrcamentoCategorias';
import BoasVindas from '@/components/Dashboard/BoasVindas';
import { fimDeHoje } from '@/lib/utils/recorrencia';
import { ITransaction } from '@/types';

export default function Dashboard() {
  const { transactions, loading: loadingTransactions } = useTransactions();
  const { investments, loading: loadingInvestments } = useInvestments();
  
  const [dataInicio, setDataInicio] = useState(getFirstDayOfMonth());
  const [dataFim, setDataFim] = useState(getLastDayOfMonth());

  // Converter para ITransaction[]
  const iTransactions = useMemo(() => {
    return transactions.map(t => ({
      ...t,
      date: new Date(t.date),
    })) as unknown as ITransaction[];
  }, [transactions]);

  const iInvestments = useMemo(() => {
    return investments.map(i => ({
      ...i,
      data: new Date(i.data),
    }));
  }, [investments]);

  // Filtrar transações por data
  const filteredTransactions = useMemo(() => {
    return iTransactions.filter(t => {
      if (t.isInvestmentTransfer) return false;
      
      const transactionDate = new Date(t.date);
      const startDate = new Date(dataInicio);
      const endDate = new Date(dataFim);
      return transactionDate >= startDate && transactionDate <= endDate;
    });
  }, [iTransactions, dataInicio, dataFim]);

  // Calcular valores
  const receitas = useMemo(() => calculateReceitas(filteredTransactions), [filteredTransactions]);
  const despesas = useMemo(() => calculateDespesas(filteredTransactions), [filteredTransactions]);
  // Saldo e patrimônio consideram só o que já aconteceu (até hoje).
  // Parcelas e contas com data futura ficam em "Contas a pagar".
  const ateHoje = useMemo(() => {
    const limite = fimDeHoje();
    return iTransactions.filter((t) => new Date(t.date) <= limite);
  }, [iTransactions]);
  const saldo = useMemo(() => calculateSaldoAtual(ateHoje), [ateHoje]);
  const patrimonio = useMemo(() => calculatePatrimonioTotal(ateHoje, iInvestments as any), [ateHoje, iInvestments]);

  const clearFilters = () => {
    setDataInicio(getFirstDayOfMonth());
    setDataFim(getLastDayOfMonth());
  };

  // Atalhos de período
  const toISO = (d: Date) => {
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().split('T')[0];
  };
  const aplicarPeriodo = (tipo: 'mes' | 'mesPassado' | '3meses' | 'ano') => {
    const hoje = new Date();
    if (tipo === 'mes') return clearFilters();
    if (tipo === 'mesPassado') {
      setDataInicio(toISO(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)));
      setDataFim(toISO(new Date(hoje.getFullYear(), hoje.getMonth(), 0)));
    }
    if (tipo === '3meses') {
      setDataInicio(toISO(new Date(hoje.getFullYear(), hoje.getMonth() - 2, 1)));
      setDataFim(getLastDayOfMonth());
    }
    if (tipo === 'ano') {
      setDataInicio(toISO(new Date(hoje.getFullYear(), 0, 1)));
      setDataFim(toISO(new Date(hoje.getFullYear(), 11, 31)));
    }
  };
  const fmt = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR');

  if (loadingTransactions || loadingInvestments) {
    return (
      <Layout>
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        {/* Primeiros passos: só enquanto não houver nenhum lançamento */}
        {transactions.length === 0 && <BoasVindas />}

        {/* Barra de período */}
        <div className="bg-white rounded-2xl shadow-lg px-4 py-3 flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span>
              Período: <strong className="text-gray-800">{fmt(dataInicio)}</strong> até{' '}
              <strong className="text-gray-800">{fmt(dataFim)}</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
            {[
              { id: 'mes', label: 'Este mês' },
              { id: 'mesPassado', label: 'Mês passado' },
              { id: '3meses', label: '3 meses' },
              { id: 'ano', label: 'Este ano' },
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => aplicarPeriodo(p.id as any)}
                className="px-3 py-1.5 text-sm font-medium rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors"
              >
                {p.label}
              </button>
            ))}
            <span className="hidden sm:block w-px h-6 bg-gray-200 mx-1" />
            <input
              type="date"
              value={dataInicio}
              onChange={(e) => setDataInicio(e.target.value)}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg"
              aria-label="Data início"
            />
            <span className="text-gray-400 text-sm">até</span>
            <input
              type="date"
              value={dataFim}
              onChange={(e) => setDataFim(e.target.value)}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg"
              aria-label="Data fim"
            />
          </div>
        </div>

        {/* Indicadores */}
        <BalanceCards receitas={receitas} despesas={despesas} saldo={saldo} patrimonio={patrimonio} />

        {/* Evolução + orçamento lado a lado em telas grandes */}
        <div className="grid grid-cols-1 2xl:grid-cols-3 gap-6">
          <div className="2xl:col-span-2">
            <EvolucaoPatrimonial transactions={ateHoje} investments={iInvestments} />
          </div>
          <OrcamentoCategorias transactions={iTransactions} />
        </div>

        {/* Categorias e comparação */}
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          <DonutChart transactions={filteredTransactions} type="receita" title="Receitas por Categoria" icon="💰" />
          <DonutChart transactions={filteredTransactions} type="despesa" title="Despesas por Categoria" icon="💸" />
          <ReceitasDespesasChart transactions={filteredTransactions} />
        </div>

        {/* Projeções */}
        <ProjecoesFinanceiras transactions={ateHoje} />

        {/* Maiores fornecedores */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <FornecedorChart transactions={filteredTransactions} type="gasto" />
          <FornecedorChart transactions={filteredTransactions} type="recebido" />
        </div>

        {/* Rodapé de números */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 lg:gap-6">
          <div className="bg-white rounded-2xl shadow-lg p-5 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">Transações registradas</p>
              <p className="mt-1 text-2xl font-bold text-gray-900 tabular">
                {transactions.filter((t) => !t.isInvestmentTransfer).length}
              </p>
            </div>
            <span className="text-xs text-gray-400">desde o início</span>
          </div>
          <div className="bg-white rounded-2xl shadow-lg p-5 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">Operações de investimento</p>
              <p className="mt-1 text-2xl font-bold text-gray-900 tabular">{investments.length}</p>
            </div>
            <span className="text-xs text-gray-400">aplicações e resgates</span>
          </div>
        </div>
      </div>
    </Layout>
  );
}
