/**
 * Série mês a mês do patrimônio, usada no gráfico "Evolução Patrimonial".
 *
 * Para cada mês, calcula a foto do FIM daquele mês:
 *  - saldo em conta  = receitas - despesas até o fim do mês
 *  - investimentos   = aplicações - resgates + rendimentos até o fim do mês
 *  - patrimônio      = soma dos dois
 * Meses sem nenhum movimento repetem o valor do mês anterior
 * (antes eles sumiam do gráfico, e a linha "pulava").
 */

interface Tx {
  type: 'receita' | 'despesa';
  amount: number;
  date: Date | string;
}

interface Inv {
  tipo: 'aplicacao' | 'resgate';
  valor: number;
  rentabilidade?: number;
  data: Date | string;
}

export interface PontoEvolucao {
  chave: string; // "2026-12"
  rotulo: string; // "dez/26"
  saldo: number;
  investimentos: number;
  patrimonio: number;
}

const chaveMes = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export function serieEvolucao(
  transactions: Tx[],
  investments: Inv[],
  meses: number | 'tudo',
  hoje = new Date()
): PontoEvolucao[] {
  const datas = [
    ...transactions.map((t) => new Date(t.date)),
    ...investments.map((i) => new Date(i.data)),
  ].filter((d) => !Number.isNaN(d.getTime()) && d <= hoje);

  if (datas.length === 0) return [];

  // Primeiro mês do gráfico
  const primeiro = new Date(Math.min(...datas.map((d) => d.getTime())));
  let inicio = new Date(primeiro.getFullYear(), primeiro.getMonth(), 1);
  if (meses !== 'tudo') {
    const corte = new Date(hoje.getFullYear(), hoje.getMonth() - (meses - 1), 1);
    if (corte > inicio) inicio = corte;
  }

  // Quanto cada mês mudou (variação), para depois acumular
  const varSaldo = new Map<string, number>();
  const varInv = new Map<string, number>();
  let saldoAntes = 0; // tudo que aconteceu antes do primeiro mês mostrado
  let invAntes = 0;

  transactions.forEach((t) => {
    const d = new Date(t.date);
    if (d > hoje) return;
    const v = t.type === 'receita' ? t.amount : -Math.abs(t.amount);
    if (d < inicio) saldoAntes += v;
    else varSaldo.set(chaveMes(d), (varSaldo.get(chaveMes(d)) || 0) + v);
  });

  investments.forEach((i) => {
    const d = new Date(i.data);
    if (d > hoje) return;
    const v = (i.tipo === 'aplicacao' ? i.valor : -i.valor) + (i.rentabilidade || 0);
    if (d < inicio) invAntes += v;
    else varInv.set(chaveMes(d), (varInv.get(chaveMes(d)) || 0) + v);
  });

  const pontos: PontoEvolucao[] = [];
  let saldo = saldoAntes;
  let inv = invAntes;
  const fim = new Date(hoje.getFullYear(), hoje.getMonth(), 1);

  for (let d = new Date(inicio); d <= fim; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
    const k = chaveMes(d);
    saldo += varSaldo.get(k) || 0;
    inv += varInv.get(k) || 0;
    const r = (n: number) => Math.round(n * 100) / 100;
    pontos.push({
      chave: k,
      rotulo: d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('. de ', '/').replace('.', ''),
      saldo: r(saldo),
      investimentos: r(inv),
      patrimonio: r(saldo + inv),
    });
  }

  return pontos;
}
