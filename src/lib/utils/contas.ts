/**
 * Regras de contas e cartões de crédito (funções puras, sem banco).
 *
 * Conta (corrente, poupança, carteira):
 *   saldo = saldo inicial + receitas - despesas + transferências recebidas - enviadas
 *   (só o que já aconteceu: parcelas futuras não entram)
 *
 * Cartão de crédito:
 *   - Cada compra entra na fatura que FECHA no próximo dia de fechamento.
 *     Ex.: fecha dia 5. Compra em 03/12 -> fatura de dezembro (fecha 05/12).
 *          Compra em 06/12 -> fatura de janeiro (fecha 05/01).
 *   - A fatura vence no dia de vencimento seguinte ao fechamento.
 *   - "Pagar a fatura" = transferência de uma conta para o cartão.
 */

export type TipoConta = 'corrente' | 'poupanca' | 'carteira' | 'cartao';

export interface ContaLike {
  _id: string;
  type: TipoConta;
  initialBalance?: number;
  creditLimit?: number;
  closingDay?: number;
  dueDay?: number;
}

export interface TxLike {
  type: 'receita' | 'despesa';
  amount: number;
  date: Date | string;
  account?: any;
}

export interface TransferLike {
  from: any;
  to: any;
  amount: number;
  date: Date | string;
  faturaRef?: string | null;
}

export type StatusFatura = 'aberta' | 'fechada' | 'paga' | 'vencida';

export interface Fatura {
  ref: string; // "2026-12" = mês em que a fatura fecha
  fechamento: Date;
  vencimento: Date;
  total: number;
  pago: number;
  status: StatusFatura;
}

const id = (v: any) => (v && typeof v === 'object' ? String(v._id) : v ? String(v) : '');
const r2 = (n: number) => Math.round(n * 100) / 100;
const fimDoDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
const ref = (ano: number, mes: number) => `${ano}-${String(mes + 1).padStart(2, '0')}`;

/** Dia do mês respeitando meses curtos (dia 31 em fevereiro vira 28/29) */
function dia(ano: number, mes: number, d: number) {
  const ultimo = new Date(ano, mes + 1, 0).getDate();
  return new Date(ano, mes, Math.min(d, ultimo), 12);
}

/** Em qual fatura (mês de fechamento) uma compra cai */
export function faturaDaCompra(data: Date | string, closingDay: number): string {
  const d = new Date(data);
  const fechaEsteMes = dia(d.getFullYear(), d.getMonth(), closingDay);
  // Compra até o dia do fechamento (inclusive) entra na fatura deste mês
  if (d.getDate() <= fechaEsteMes.getDate()) return ref(d.getFullYear(), d.getMonth());
  const prox = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  return ref(prox.getFullYear(), prox.getMonth());
}

/** Datas de fechamento e vencimento de uma fatura */
export function datasDaFatura(faturaRef: string, closingDay: number, dueDay: number) {
  const [a, m] = faturaRef.split('-').map(Number);
  const fechamento = dia(a, m - 1, closingDay);
  // Vence no mesmo mês se o vencimento for depois do fechamento; senão, no mês seguinte
  const vencimento = dueDay > closingDay ? dia(a, m - 1, dueDay) : dia(a, m, dueDay);
  return { fechamento, vencimento };
}

/** Saldo de uma conta (não cartão) até hoje */
export function saldoConta(conta: ContaLike, txs: TxLike[], transfers: TransferLike[], hoje = new Date()): number {
  const limite = fimDoDia(hoje);
  let saldo = conta.initialBalance || 0;
  txs.forEach((t) => {
    if (id(t.account) !== conta._id || new Date(t.date) > limite) return;
    saldo += t.type === 'receita' ? t.amount : -t.amount;
  });
  transfers.forEach((tr) => {
    if (new Date(tr.date) > limite) return;
    if (id(tr.to) === conta._id) saldo += tr.amount;
    if (id(tr.from) === conta._id) saldo -= tr.amount;
  });
  return r2(saldo);
}

/** Faturas de um cartão (da mais antiga para a mais nova) */
export function faturasCartao(cartao: ContaLike, txs: TxLike[], transfers: TransferLike[], hoje = new Date()): Fatura[] {
  const fecha = cartao.closingDay || 1;
  const vence = cartao.dueDay || 10;
  const totais = new Map<string, number>();
  const pagos = new Map<string, number>();

  txs.forEach((t) => {
    if (id(t.account) !== cartao._id) return;
    const k = faturaDaCompra(t.date, fecha);
    // Estorno/crédito no cartão (receita) abate a fatura
    totais.set(k, (totais.get(k) || 0) + (t.type === 'despesa' ? t.amount : -t.amount));
  });
  transfers.forEach((tr) => {
    if (id(tr.to) !== cartao._id) return;
    const k = tr.faturaRef || faturaDaCompra(tr.date, fecha);
    pagos.set(k, (pagos.get(k) || 0) + tr.amount);
  });

  // Sempre mostra a fatura atual, mesmo sem compras
  const atual = faturaDaCompra(hoje, fecha);
  if (!totais.has(atual)) totais.set(atual, 0);

  return Array.from(new Set([...totais.keys(), ...pagos.keys()]))
    .sort()
    .map((k) => {
      const { fechamento, vencimento } = datasDaFatura(k, fecha, vence);
      const total = r2(totais.get(k) || 0);
      const pago = r2(pagos.get(k) || 0);
      let status: StatusFatura;
      if (hoje <= fimDoDia(fechamento)) status = 'aberta';
      else if (pago >= total - 0.005) status = 'paga';
      else if (hoje > fimDoDia(vencimento)) status = 'vencida';
      else status = 'fechada';
      return { ref: k, fechamento, vencimento, total, pago, status };
    });
}

/** Resumo do cartão para os cards da tela */
export function resumoCartao(cartao: ContaLike, txs: TxLike[], transfers: TransferLike[], hoje = new Date()) {
  const faturas = faturasCartao(cartao, txs, transfers, hoje);
  const atualRef = faturaDaCompra(hoje, cartao.closingDay || 1);
  const faturaAtual = faturas.find((f) => f.ref === atualRef)!;
  // Fatura a pagar = a fechada mais antiga ainda não paga (se houver)
  const aPagar = faturas.find((f) => f.status === 'fechada' || f.status === 'vencida') || null;

  // Limite usado = tudo que foi comprado (inclusive parcelas futuras) - pagamentos
  const usado = r2(faturas.reduce((s, f) => s + Math.max(f.total - f.pago, 0), 0));
  const limite = cartao.creditLimit || 0;
  return {
    faturas,
    faturaAtual,
    aPagar,
    limiteUsado: usado,
    limiteDisponivel: r2(limite - usado),
  };
}
