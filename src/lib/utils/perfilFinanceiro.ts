/**
 * Estatísticas do Perfil, calculadas a partir dos lançamentos e investimentos.
 * Considera só o que já aconteceu (sem parcelas futuras) e ignora as
 * transferências automáticas para investimentos.
 */

interface Tx {
  type: 'receita' | 'despesa';
  amount: number;
  date: Date | string;
  isInvestmentTransfer?: boolean;
  description?: string;
  category?: any;
  fornecedor?: any;
}

interface Inv {
  tipo: 'aplicacao' | 'resgate';
  valor: number;
  rentabilidade?: number;
}

export interface Criterio {
  texto: string;
  pontos: number;
  maximo: number;
}

export interface PerfilFinanceiro {
  totalLancamentos: number;
  mesesComRegistro: number;
  receitas3m: number;
  despesas3m: number;
  taxaEconomia3m: number | null; // % das receitas que sobrou (null = sem receitas)
  gastoMedioMensal: number;
  maiorDespesa: { nome: string; valor: number; data: Date } | null;
  categoriaMaisGasta: { nome: string; icone: string; valor: number } | null;
  patrimonioInvestido: number;
  mesesNoAzul: number; // dos últimos 3 meses, em quantos receitas >= despesas
  nota: number;
  criterios: Criterio[];
}

const nomeDe = (v: any) => (v && typeof v === 'object' ? v.name || v.nome : '') || '';
const chave = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`;

export function calcularPerfil(transactions: Tx[], investments: Inv[], hoje = new Date()): PerfilFinanceiro {
  const fimHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate(), 23, 59, 59, 999);
  const reais = transactions.filter((t) => !t.isInvestmentTransfer && new Date(t.date) <= fimHoje);

  // Janela dos últimos 3 meses (inclui o mês atual)
  const inicio3m = new Date(hoje.getFullYear(), hoje.getMonth() - 2, 1);
  const ultimos3 = reais.filter((t) => new Date(t.date) >= inicio3m);
  const receitas3m = ultimos3.filter((t) => t.type === 'receita').reduce((s, t) => s + t.amount, 0);
  const despesas3m = ultimos3.filter((t) => t.type === 'despesa').reduce((s, t) => s + t.amount, 0);
  const taxaEconomia3m = receitas3m > 0 ? ((receitas3m - despesas3m) / receitas3m) * 100 : null;

  // Meses "no azul"
  let mesesNoAzul = 0;
  for (let i = 0; i < 3; i++) {
    const m = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
    const doMes = reais.filter((t) => chave(new Date(t.date)) === chave(m));
    if (doMes.length === 0) continue;
    const r = doMes.filter((t) => t.type === 'receita').reduce((s, t) => s + t.amount, 0);
    const d = doMes.filter((t) => t.type === 'despesa').reduce((s, t) => s + t.amount, 0);
    if (r >= d) mesesNoAzul++;
  }

  // Últimos 12 meses: maior despesa e categoria mais gasta
  const inicio12m = new Date(hoje.getFullYear(), hoje.getMonth() - 11, 1);
  const despesas12 = reais.filter((t) => t.type === 'despesa' && new Date(t.date) >= inicio12m);

  let maiorDespesa: PerfilFinanceiro['maiorDespesa'] = null;
  despesas12.forEach((t) => {
    if (!maiorDespesa || t.amount > maiorDespesa.valor) {
      maiorDespesa = {
        nome: nomeDe(t.fornecedor) || t.description || nomeDe(t.category) || 'Despesa',
        valor: t.amount,
        data: new Date(t.date),
      };
    }
  });

  const porCategoria = new Map<string, { nome: string; icone: string; valor: number }>();
  despesas12.forEach((t) => {
    const nome = nomeDe(t.category) || 'Sem categoria';
    const atual = porCategoria.get(nome) || { nome, icone: t.category?.icon || '🏷️', valor: 0 };
    atual.valor += t.amount;
    porCategoria.set(nome, atual);
  });
  const categoriaMaisGasta = Array.from(porCategoria.values()).sort((a, b) => b.valor - a.valor)[0] || null;

  const mesesComRegistro = new Set(reais.map((t) => chave(new Date(t.date)))).size;

  const patrimonioInvestido = investments.reduce(
    (s, i) => s + (i.tipo === 'aplicacao' ? i.valor : -i.valor) + (i.rentabilidade || 0),
    0
  );

  // ===== Nota de 0 a 100, com critérios visíveis =====
  const criterios: Criterio[] = [];
  const taxa = taxaEconomia3m ?? -Infinity;
  criterios.push({
    texto: 'Guarda pelo menos 20% do que ganha (últimos 3 meses)',
    pontos: taxa >= 20 ? 40 : taxa >= 10 ? 25 : taxa >= 0 ? 10 : 0,
    maximo: 40,
  });
  criterios.push({
    texto: 'Gastou menos do que ganhou nos últimos 3 meses',
    pontos: Math.round((mesesNoAzul / 3) * 30),
    maximo: 30,
  });
  criterios.push({
    texto: 'Tem dinheiro investido',
    pontos: patrimonioInvestido > 0 ? 20 : 0,
    maximo: 20,
  });
  criterios.push({
    texto: 'Registra as finanças há pelo menos 3 meses',
    pontos: mesesComRegistro >= 3 ? 10 : Math.round((mesesComRegistro / 3) * 10),
    maximo: 10,
  });
  const nota = criterios.reduce((s, c) => s + c.pontos, 0);

  const r2 = (n: number) => Math.round(n * 100) / 100;
  return {
    totalLancamentos: reais.length,
    mesesComRegistro,
    receitas3m: r2(receitas3m),
    despesas3m: r2(despesas3m),
    taxaEconomia3m: taxaEconomia3m === null ? null : Math.round(taxaEconomia3m * 10) / 10,
    gastoMedioMensal: r2(despesas3m / 3),
    maiorDespesa,
    categoriaMaisGasta,
    patrimonioInvestido: r2(patrimonioInvestido),
    mesesNoAzul,
    nota,
    criterios,
  };
}
