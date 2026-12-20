/**
 * Resumo de um mês comparado com o mês anterior (página "Relatório").
 * Ignora transferências automáticas para investimentos.
 */

interface Tx {
  _id?: string;
  type: 'receita' | 'despesa';
  amount: number;
  date: Date | string;
  isInvestmentTransfer?: boolean;
  description?: string;
  category?: any;
  fornecedor?: any;
}

export interface LinhaCategoria {
  nome: string;
  icone: string;
  atual: number;
  anterior: number;
  variacao: number | null; // % (null quando o mês anterior era 0)
  participacao: number; // % do total de despesas do mês
}

export interface RelatorioMensal {
  receitas: number;
  despesas: number;
  saldo: number;
  receitasAnterior: number;
  despesasAnterior: number;
  saldoAnterior: number;
  variacaoDespesas: number | null;
  variacaoReceitas: number | null;
  categorias: LinhaCategoria[];
  maioresDespesas: { nome: string; categoria: string; valor: number; data: Date }[];
  quantidade: number;
  destaques: string[];
}

const nomeDe = (v: any) => (v && typeof v === 'object' ? v.name || v.nome : '') || '';
const r2 = (n: number) => Math.round(n * 100) / 100;
const pct = (atual: number, anterior: number) =>
  anterior > 0 ? Math.round(((atual - anterior) / anterior) * 1000) / 10 : null;
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function relatorioDoMes(transactions: Tx[], ano: number, mes: number): RelatorioMensal {
  const doMes = (a: number, m: number) =>
    transactions.filter((t) => {
      if (t.isInvestmentTransfer) return false;
      const d = new Date(t.date);
      return d.getFullYear() === a && d.getMonth() === m;
    });

  const atual = doMes(ano, mes);
  const ant = new Date(ano, mes - 1, 1);
  const anterior = doMes(ant.getFullYear(), ant.getMonth());

  const soma = (lista: Tx[], tipo: 'receita' | 'despesa') =>
    lista.filter((t) => t.type === tipo).reduce((s, t) => s + t.amount, 0);

  const receitas = soma(atual, 'receita');
  const despesas = soma(atual, 'despesa');
  const receitasAnterior = soma(anterior, 'receita');
  const despesasAnterior = soma(anterior, 'despesa');

  // Despesas por categoria, mês atual x anterior
  const mapa = new Map<string, { nome: string; icone: string; atual: number; anterior: number }>();
  const acumular = (lista: Tx[], campo: 'atual' | 'anterior') =>
    lista
      .filter((t) => t.type === 'despesa')
      .forEach((t) => {
        const nome = nomeDe(t.category) || 'Sem categoria';
        const item = mapa.get(nome) || { nome, icone: t.category?.icon || '🏷️', atual: 0, anterior: 0 };
        item[campo] += t.amount;
        mapa.set(nome, item);
      });
  acumular(atual, 'atual');
  acumular(anterior, 'anterior');

  const categorias: LinhaCategoria[] = Array.from(mapa.values())
    .map((c) => ({
      ...c,
      atual: r2(c.atual),
      anterior: r2(c.anterior),
      variacao: pct(c.atual, c.anterior),
      participacao: despesas > 0 ? Math.round((c.atual / despesas) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.atual - a.atual || b.anterior - a.anterior);

  const maioresDespesas = atual
    .filter((t) => t.type === 'despesa')
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5)
    .map((t) => ({
      nome: nomeDe(t.fornecedor) || t.description || 'Despesa',
      categoria: nomeDe(t.category) || 'Sem categoria',
      valor: t.amount,
      data: new Date(t.date),
    }));

  // Frases automáticas para o topo do relatório
  const destaques: string[] = [];
  const saldo = receitas - despesas;
  if (atual.length === 0) {
    destaques.push('Nenhum lançamento neste mês.');
  } else {
    if (receitas > 0) {
      const taxa = (saldo / receitas) * 100;
      destaques.push(
        saldo >= 0
          ? `Sobraram ${brl(saldo)}: você guardou ${taxa.toFixed(0)}% do que recebeu.`
          : `Você gastou ${brl(-saldo)} a mais do que recebeu.`
      );
    }
    const vd = pct(despesas, despesasAnterior);
    if (vd !== null && Math.abs(vd) >= 5) {
      destaques.push(`As despesas ${vd > 0 ? 'subiram' : 'caíram'} ${Math.abs(vd).toFixed(0)}% em relação ao mês anterior.`);
    }
    const subiu = categorias
      .filter((c) => c.anterior > 0 && c.atual - c.anterior >= 50)
      .sort((a, b) => b.atual - b.anterior - (a.atual - a.anterior))[0];
    if (subiu) {
      destaques.push(`${subiu.nome} foi o que mais aumentou: +${brl(subiu.atual - subiu.anterior)}.`);
    }
    if (categorias[0] && categorias[0].atual > 0) {
      destaques.push(`${categorias[0].nome} levou ${categorias[0].participacao.toFixed(0)}% das despesas do mês.`);
    }
  }

  return {
    receitas: r2(receitas),
    despesas: r2(despesas),
    saldo: r2(saldo),
    receitasAnterior: r2(receitasAnterior),
    despesasAnterior: r2(despesasAnterior),
    saldoAnterior: r2(receitasAnterior - despesasAnterior),
    variacaoDespesas: pct(despesas, despesasAnterior),
    variacaoReceitas: pct(receitas, receitasAnterior),
    categorias,
    maioresDespesas,
    quantidade: atual.length,
    destaques,
  };
}
