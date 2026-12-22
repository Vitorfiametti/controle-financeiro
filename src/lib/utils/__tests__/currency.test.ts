import { describe, it, expect, afterEach } from 'vitest';
import { formatCurrency, formatCurrencyVisivel, setOcultarValores, VALOR_OCULTO } from '../currency';
import { relatorioDoMes } from '../relatorioMensal';

afterEach(() => setOcultarValores(false));

describe('modo privado (esconder valores)', () => {
  it('normal: mostra o valor', () => {
    expect(formatCurrency(1234.5)).toMatch(/1\.234,50/);
  });

  it('ligado: esconde qualquer valor', () => {
    setOcultarValores(true);
    expect(formatCurrency(1234.5)).toBe(VALOR_OCULTO);
    expect(formatCurrency(-10)).toBe(VALOR_OCULTO);
  });

  it('formatCurrencyVisivel ignora o modo privado', () => {
    setOcultarValores(true);
    expect(formatCurrencyVisivel(10)).toMatch(/10,00/);
  });

  it('as frases do relatório também escondem os valores', () => {
    setOcultarValores(true);
    const r = relatorioDoMes(
      [
        { type: 'receita', amount: 1000, date: new Date(2026, 11, 1) },
        { type: 'despesa', amount: 400, date: new Date(2026, 11, 2) },
      ],
      2026,
      11
    );
    expect(r.destaques[0]).toContain(VALOR_OCULTO);
    expect(r.destaques.join(' ')).not.toMatch(/600/);
  });
});
