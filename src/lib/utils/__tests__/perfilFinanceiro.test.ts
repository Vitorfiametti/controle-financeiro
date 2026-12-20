import { describe, it, expect } from 'vitest';
import { calcularPerfil } from '../perfilFinanceiro';

const hoje = new Date(2026, 11, 20, 12); // 20/dez/2026
const mercado = { name: 'Mercado', icon: '🛒' };
const aluguel = { name: 'Aluguel', icon: '🏠' };

const tx = [
  // out, nov, dez: salário 5000, aluguel 1500, mercado 700
  ...[9, 10, 11].flatMap((m) => [
    { type: 'receita' as const, amount: 5000, date: new Date(2026, m, 5) },
    { type: 'despesa' as const, amount: 1500, date: new Date(2026, m, 10), category: aluguel },
    { type: 'despesa' as const, amount: 700, date: new Date(2026, m, 15), category: mercado },
  ]),
  // parcela futura: não pode contar
  { type: 'despesa' as const, amount: 9999, date: new Date(2027, 0, 10), category: mercado },
  // transferência para investimento: não pode contar
  { type: 'despesa' as const, amount: 1000, date: new Date(2026, 11, 1), isInvestmentTransfer: true },
];

describe('calcularPerfil', () => {
  const p = calcularPerfil(tx, [{ tipo: 'aplicacao', valor: 1000, rentabilidade: 30 }], hoje);

  it('ignora lançamentos futuros e transferências de investimento', () => {
    expect(p.totalLancamentos).toBe(9);
    expect(p.despesas3m).toBe(6600);
  });

  it('calcula a taxa de economia dos últimos 3 meses', () => {
    // (15000 - 6600) / 15000 = 56%
    expect(p.taxaEconomia3m).toBe(56);
    expect(p.gastoMedioMensal).toBe(2200);
  });

  it('acha a categoria mais gasta pelo NOME (não "[object Object]")', () => {
    expect(p.categoriaMaisGasta).toMatchObject({ nome: 'Aluguel', valor: 4500 });
  });

  it('nota máxima quando todos os critérios são atendidos', () => {
    expect(p.mesesNoAzul).toBe(3);
    expect(p.patrimonioInvestido).toBe(1030);
    expect(p.nota).toBe(100);
  });

  it('sem dados, nada quebra', () => {
    const vazio = calcularPerfil([], [], hoje);
    expect(vazio.taxaEconomia3m).toBeNull();
    expect(vazio.maiorDespesa).toBeNull();
    expect(vazio.nota).toBe(0);
  });
});
