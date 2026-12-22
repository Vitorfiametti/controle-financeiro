import { describe, it, expect } from 'vitest';
import { faturaDaCompra, datasDaFatura, saldoConta, faturasCartao, resumoCartao } from '../contas';

const nubank = { _id: 'c1', type: 'cartao' as const, creditLimit: 3000, closingDay: 5, dueDay: 12 };
const corrente = { _id: 'a1', type: 'corrente' as const, initialBalance: 1000 };

describe('em qual fatura a compra cai', () => {
  it('até o dia do fechamento entra na fatura do mês', () => {
    expect(faturaDaCompra(new Date(2026, 11, 3), 5)).toBe('2026-12');
    expect(faturaDaCompra(new Date(2026, 11, 5), 5)).toBe('2026-12');
  });
  it('depois do fechamento vai para o mês seguinte (inclusive virando o ano)', () => {
    expect(faturaDaCompra(new Date(2026, 11, 6), 5)).toBe('2027-01');
  });
  it('fechamento dia 31 em fevereiro usa o último dia do mês', () => {
    expect(faturaDaCompra(new Date(2026, 1, 28), 31)).toBe('2026-02');
  });
});

describe('vencimento', () => {
  it('vencimento depois do fechamento: mesmo mês', () => {
    const { vencimento } = datasDaFatura('2026-12', 5, 12);
    expect([vencimento.getMonth(), vencimento.getDate()]).toEqual([11, 12]);
  });
  it('vencimento antes do fechamento: mês seguinte', () => {
    const { vencimento } = datasDaFatura('2026-12', 28, 5);
    expect([vencimento.getFullYear(), vencimento.getMonth(), vencimento.getDate()]).toEqual([2027, 0, 5]);
  });
});

describe('saldo de conta', () => {
  it('saldo inicial + receitas - despesas + transferências, só até hoje', () => {
    const hoje = new Date(2026, 11, 20, 12);
    const s = saldoConta(
      corrente,
      [
        { type: 'receita', amount: 5000, date: new Date(2026, 11, 5), account: 'a1' },
        { type: 'despesa', amount: 300, date: new Date(2026, 11, 8), account: { _id: 'a1' } },
        { type: 'despesa', amount: 999, date: new Date(2027, 0, 8), account: 'a1' }, // futura
        { type: 'despesa', amount: 50, date: new Date(2026, 11, 8), account: 'outra' },
      ],
      [{ from: 'a1', to: 'c1', amount: 700, date: new Date(2026, 11, 12) }],
      hoje
    );
    expect(s).toBe(1000 + 5000 - 300 - 700);
  });
});

describe('faturas do cartão', () => {
  const compras = [
    { type: 'despesa' as const, amount: 200, date: new Date(2026, 10, 20), account: 'c1' }, // fatura dez
    { type: 'despesa' as const, amount: 100, date: new Date(2026, 11, 3), account: 'c1' }, // fatura dez
    { type: 'despesa' as const, amount: 400, date: new Date(2026, 11, 10), account: 'c1' }, // fatura jan
    { type: 'receita' as const, amount: 50, date: new Date(2026, 11, 11), account: 'c1' }, // estorno jan
  ];

  it('soma por fatura e abate estornos', () => {
    const f = faturasCartao(nubank, compras, [], new Date(2026, 11, 20));
    expect(f.map((x) => [x.ref, x.total])).toEqual([
      ['2026-12', 300],
      ['2027-01', 350],
    ]);
  });

  it('status: vencida sem pagamento, paga com pagamento, aberta antes do fechamento', () => {
    const hoje = new Date(2026, 11, 20);
    expect(faturasCartao(nubank, compras, [], hoje)[0].status).toBe('vencida');
    const pagas = faturasCartao(nubank, compras, [{ from: 'a1', to: 'c1', amount: 300, date: new Date(2026, 11, 10), faturaRef: '2026-12' }], hoje);
    expect(pagas[0].status).toBe('paga');
    expect(pagas[1].status).toBe('aberta');
  });

  it('limite usado inclui parcelas futuras e desconta pagamentos', () => {
    const r = resumoCartao(
      nubank,
      [...compras, { type: 'despesa', amount: 1000, date: new Date(2027, 2, 1), account: 'c1' }],
      [{ from: 'a1', to: 'c1', amount: 300, date: new Date(2026, 11, 10), faturaRef: '2026-12' }],
      new Date(2026, 11, 20)
    );
    expect(r.limiteUsado).toBe(350 + 1000);
    expect(r.limiteDisponivel).toBe(3000 - 1350);
    expect(r.faturaAtual.ref).toBe('2027-01');
    expect(r.aPagar).toBeNull();
  });
});
