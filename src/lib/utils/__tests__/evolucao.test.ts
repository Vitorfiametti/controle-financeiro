import { describe, it, expect } from 'vitest';
import { serieEvolucao } from '../evolucao';

const hoje = new Date(2026, 11, 14, 12); // 14/dez/2026

describe('serieEvolucao', () => {
  it('preenche meses sem movimento repetindo o valor anterior', () => {
    const pontos = serieEvolucao(
      [
        { type: 'receita', amount: 1000, date: new Date(2026, 8, 5) }, // set
        { type: 'despesa', amount: 200, date: new Date(2026, 10, 5) }, // nov
      ],
      [],
      'tudo',
      hoje
    );
    expect(pontos.map((p) => p.chave)).toEqual(['2026-09', '2026-10', '2026-11', '2026-12']);
    expect(pontos.map((p) => p.saldo)).toEqual([1000, 1000, 800, 800]);
  });

  it('soma investimentos (aplicação - resgate + rendimento) no patrimônio', () => {
    const pontos = serieEvolucao(
      [{ type: 'receita', amount: 5000, date: new Date(2026, 10, 1) }],
      [
        { tipo: 'aplicacao', valor: 2000, rentabilidade: 50, data: new Date(2026, 10, 10) },
        { tipo: 'resgate', valor: 500, data: new Date(2026, 11, 2) },
      ],
      'tudo',
      hoje
    );
    expect(pontos[0]).toMatchObject({ saldo: 5000, investimentos: 2050, patrimonio: 7050 });
    expect(pontos[1]).toMatchObject({ investimentos: 1550, patrimonio: 6550 });
  });

  it('no período de 6 meses, o que veio antes entra como ponto de partida', () => {
    const pontos = serieEvolucao(
      [
        { type: 'receita', amount: 300, date: new Date(2025, 0, 1) }, // bem antigo
        { type: 'receita', amount: 100, date: new Date(2026, 11, 1) },
      ],
      [],
      6,
      hoje
    );
    expect(pontos).toHaveLength(6);
    expect(pontos[0]).toMatchObject({ chave: '2026-07', saldo: 300 });
    expect(pontos[5]).toMatchObject({ chave: '2026-12', saldo: 400 });
  });

  it('ignora lançamentos futuros (parcelas que ainda vão vencer)', () => {
    const pontos = serieEvolucao(
      [
        { type: 'receita', amount: 100, date: new Date(2026, 11, 1) },
        { type: 'despesa', amount: 50, date: new Date(2027, 2, 1) },
      ],
      [],
      'tudo',
      hoje
    );
    expect(pontos.at(-1)).toMatchObject({ chave: '2026-12', saldo: 100 });
  });
});
