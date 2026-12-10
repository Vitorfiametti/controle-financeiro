import { formatCurrency } from '@/lib/utils';

interface BalanceCardsProps {
  receitas: number;
  despesas: number;
  saldo: number;
  patrimonio: number;
}

const icones = {
  receita: 'M7 17L17 7M17 7H8M17 7v9',
  despesa: 'M17 7L7 17M7 17h9M7 17V8',
  saldo: 'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z',
  patrimonio: 'M12 8c-1.7 0-3 .9-3 2s1.3 2 3 2 3 .9 3 2-1.3 2-3 2m0-8c1.1 0 2.1.4 2.6 1M12 8V7m0 1v8m0 0v1m0-1c-1.1 0-2.1-.4-2.6-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
};

function Card({
  titulo,
  valor,
  icone,
  cor,
  legenda,
  negativo,
}: {
  titulo: string;
  valor: number;
  icone: string;
  cor: string; // classes do "badge" do ícone
  legenda: string;
  negativo?: boolean;
}) {
  return (
    <div className="bg-white rounded-2xl shadow-lg p-5">
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-gray-500">{titulo}</p>
        <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${cor}`}>
          <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d={icone} />
          </svg>
        </span>
      </div>
      <p className={`mt-3 text-2xl xl:text-[1.7rem] font-bold tracking-tight tabular ${negativo ? 'text-red-600' : 'text-gray-900'}`}>
        {formatCurrency(valor)}
      </p>
      <p className="mt-1 text-xs text-gray-500">{legenda}</p>
    </div>
  );
}

export default function BalanceCards({ receitas, despesas, saldo, patrimonio }: BalanceCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 lg:gap-6">
      <Card titulo="Receitas" valor={receitas} icone={icones.receita} cor="bg-green-50 text-green-600" legenda="No período selecionado" />
      <Card titulo="Despesas" valor={despesas} icone={icones.despesa} cor="bg-red-50 text-red-600" legenda="No período selecionado" />
      <Card titulo="Saldo atual" valor={saldo} icone={icones.saldo} cor="bg-brand-50 text-brand-700" legenda="Movimentações até hoje" negativo={saldo < 0} />
      <Card titulo="Patrimônio total" valor={patrimonio} icone={icones.patrimonio} cor="bg-purple-50 text-purple-600" legenda="Conta + investimentos" />
    </div>
  );
}
