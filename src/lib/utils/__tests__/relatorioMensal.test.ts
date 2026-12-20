import { describe, it, expect } from 'vitest';
import { relatorioDoMes } from '../relatorioMensal';

const lazer = { name: 'Lazer', icon: '🎮' };
const mercado = { name: 'Mercado', icon: '🛒' };

const tx = [
  // novembro
  { type: 'receita' as const, amount: 4000, date: new Date(2026, 10, 5) },
  { type: 'despesa' as const, amount: 800, date: new Date(2026, 10, 8), category: mercado },
  { type: 'despesa' as const, amount: 200, date: new Date(2026, 10, 9), category: lazer },
  // dezembro
  { type: 'receita' as const, amount: 4000, date: new Date(2026, 11, 5) },
  { type: 'despesa' as const, amount: 900, date: new Date(2026, 11, 8), category: mercado },
  { type: 'despesa' as const, amount: 500, date: new Date(2026, 11, 9), category: lazer },
  { type: 'despesa' as const, amount: 3000, date: new Date(2026, 11, 2), isInvestmentTransfer: true },
];

describe('relatorioDoMes', () => {
  const r = relatorioDoMes(tx, 2026, 11);

  it('totais do mês, sem a transferência para investimento', () => {
    expect(r).toMatchObject({ receitas: 4000, despesas: 1400, saldo: 2600, quantidade: 3 });
  });

  it('compara com o mês anterior', () => {
    expect(r.despesasAnterior).toBe(1000);
    expect(r.variacaoDespesas).toBe(40);
  });

  it('categorias com variação e participação', () => {
    const lz = r.categorias.find((c) => c.nome === 'Lazer')!;
    expect(lz).toMatchObject({ atual: 500, anterior: 200, variacao: 150 });
    expect(r.categorias[0].nome).toBe('Mercado');
    expect(r.categorias[0].participacao).toBeCloseTo(64.3, 1);
  });

  it('gera frases de destaque', () => {
    expect(r.destaques.join(' ')).toContain('guardou 65%');
    expect(r.destaques.join(' ')).toContain('subiram 40%');
    expect(r.destaques.join(' ')).toContain('Lazer foi o que mais aumentou');
  });

  it('janeiro compara com dezembro do ano anterior', () => {
    const jan = relatorioDoMes(tx, 2027, 0);
    expect(jan.despesasAnterior).toBe(1400);
    expect(jan.destaques).toEqual(['Nenhum lançamento neste mês.']);
  });
});
