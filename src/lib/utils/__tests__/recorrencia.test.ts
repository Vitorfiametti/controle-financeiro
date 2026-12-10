import { describe, it, expect } from 'vitest';
import { dividirParcelas, somarMeses, ocorrenciasPendentes, competencia, dataNoMes } from '../recorrencia';

describe('dividirParcelas', () => {
  it('divide sem perder centavos', () => {
    expect(dividirParcelas(100, 3)).toEqual([33.34, 33.33, 33.33]);
    const soma = dividirParcelas(1234.57, 7).reduce((a, b) => a + b, 0);
    expect(Math.round(soma * 100)).toBe(123457);
  });

  it('valor exato fica igual em todas', () => {
    expect(dividirParcelas(1200, 6)).toEqual([200, 200, 200, 200, 200, 200]);
  });
});

describe('datas', () => {
  it('dia 31 em fevereiro vira o último dia do mês', () => {
    expect(dataNoMes(2026, 1, 31).getDate()).toBe(28);
    expect(dataNoMes(2028, 1, 31).getDate()).toBe(29); // bissexto
  });

  it('somarMeses mantém o dia original depois de um mês curto', () => {
    const base = new Date(2026, 0, 31, 12); // 31/jan
    expect(somarMeses(base, 1).getDate()).toBe(28); // fev
    expect(somarMeses(base, 2).getDate()).toBe(31); // mar volta para 31
  });

  it('virada de ano', () => {
    const d = somarMeses(new Date(2026, 10, 10, 12), 3);
    expect(competencia(d)).toBe('2027-02');
  });
});

describe('ocorrenciasPendentes', () => {
  const inicio = new Date(2026, 8, 5, 12); // 05/set/2026

  it('gera um por mês até a data limite', () => {
    const ate = new Date(2026, 11, 9, 23); // 09/dez
    const r = ocorrenciasPendentes(inicio, 5, ate, new Set());
    expect(r.map(competencia)).toEqual(['2026-09', '2026-10', '2026-11', '2026-12']);
  });

  it('não repete meses já gerados', () => {
    const ate = new Date(2026, 11, 9, 23);
    const r = ocorrenciasPendentes(inicio, 5, ate, new Set(['2026-09', '2026-10']));
    expect(r.map(competencia)).toEqual(['2026-11', '2026-12']);
  });

  it('não gera o mês atual se o dia ainda não chegou', () => {
    const ate = new Date(2026, 11, 4, 23); // 04/dez, vence dia 5
    const r = ocorrenciasPendentes(inicio, 5, ate, new Set());
    expect(r.map(competencia)).toEqual(['2026-09', '2026-10', '2026-11']);
  });

  it('respeita a data final', () => {
    const ate = new Date(2026, 11, 9, 23);
    const fim = new Date(2026, 9, 30);
    const r = ocorrenciasPendentes(inicio, 5, ate, new Set(), fim);
    expect(r.map(competencia)).toEqual(['2026-09', '2026-10']);
  });
});
