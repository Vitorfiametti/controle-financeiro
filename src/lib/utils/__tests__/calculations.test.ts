import { describe, it, expect } from 'vitest';
import { calculateSaldoAtual } from '../calculations';

describe('calculateSaldoAtual', () => {
  it('receitas menos despesas', () => {
    const saldo = calculateSaldoAtual([
      { type: 'receita', amount: 1000, date: new Date() },
      { type: 'despesa', amount: 300, date: new Date() },
      { type: 'despesa', amount: 200.5, date: new Date() },
    ] as any);
    expect(saldo).toBe(499.5);
  });
});
