import { describe, it, expect } from 'vitest';
import { gerarAvisos } from '../avisos';

const hoje = new Date(2026, 11, 21, 10); // 21/dez/2026 10h
const mercado = { _id: 'cat1', name: 'Mercado', type: 'despesa', budget: 1000 };
const lazer = { _id: 'cat2', name: 'Lazer', type: 'despesa', budget: 200 };

describe('gerarAvisos', () => {
  it('avisa contas que vencem nos próximos 3 dias (mas não compras no cartão)', () => {
    const avisos = gerarAvisos({
      transactions: [
        { _id: 't1', type: 'despesa', amount: 1500, date: new Date(2026, 11, 22, 12), fornecedor: { name: 'Aluguel' } },
        { _id: 't2', type: 'despesa', amount: 80, date: new Date(2026, 11, 30, 12), description: 'Longe demais' },
        { _id: 't3', type: 'despesa', amount: 300, date: new Date(2026, 11, 23, 12), account: 'card1' },
      ],
      categories: [],
      goals: [],
      accounts: [{ _id: 'card1', type: 'cartao' }],
      hoje,
    });
    expect(avisos.map((a) => a.id)).toEqual(['venc-t1']);
    expect(avisos[0].titulo).toBe('Vence amanhã: Aluguel');
  });

  it('orçamento: 80% = atenção, acima de 100% = alerta', () => {
    const avisos = gerarAvisos({
      transactions: [
        { _id: 'a', type: 'despesa', amount: 850, date: new Date(2026, 11, 5), category: mercado },
        { _id: 'b', type: 'despesa', amount: 250, date: new Date(2026, 11, 6), category: 'cat2' },
        { _id: 'c', type: 'despesa', amount: 999, date: new Date(2026, 10, 6), category: mercado }, // mês passado
      ],
      categories: [mercado, lazer],
      goals: [],
      accounts: [],
      hoje,
    });
    expect(avisos.map((a) => [a.id, a.nivel])).toEqual([
      ['orc-cat2-2026-12-100', 'alerta'],
      ['orc-cat1-2026-12-80', 'atencao'],
    ]);
    expect(avisos[1].valor).toBe(150); // quanto ainda resta
  });

  it('fatura vencida, saldo negativo e meta perto do prazo', () => {
    const avisos = gerarAvisos({
      transactions: [],
      categories: [],
      goals: [
        { _id: 'g1', name: 'Viagem', targetAmount: 5000, currentAmount: 4000, deadline: new Date(2027, 0, 10) },
        { _id: 'g2', name: 'Pronta', targetAmount: 100, currentAmount: 100, deadline: new Date(2026, 11, 25) },
      ],
      accounts: [
        { _id: 'card1', type: 'cartao', name: 'Nubank', aPagar: { ref: '2026-12', total: 800, pago: 100, status: 'vencida', vencimento: new Date(2026, 11, 12) } },
        { _id: 'acc1', type: 'corrente', name: 'Inter', saldo: -50 },
      ],
      hoje,
    });
    expect(avisos.map((a) => a.id)).toEqual(['fatura-card1-2026-12-vencida', 'saldo-acc1', 'meta-g1-perto']);
    expect(avisos[0].valor).toBe(700);
  });
});
