import Account from '@/lib/models/Account';
import Transfer from '@/lib/models/Transfer';
import Transaction from '@/lib/models/Transaction';
import { saldoConta, resumoCartao } from '@/lib/utils/contas';

/** Contas do usuário com o saldo (ou, se cartão, faturas e limite) já calculados */
export async function contasComResumo(userId: string, hoje = new Date()) {
  const [contas, txs, transfers] = await Promise.all([
    (Account as any).find({ userId }).sort({ archived: 1, type: 1, name: 1 }).lean(),
    (Transaction as any).find({ userId, account: { $ne: null } }, { type: 1, amount: 1, date: 1, account: 1 }).lean(),
    (Transfer as any).find({ userId }).lean(),
  ]);
  return contas.map((c: any) => {
    const conta = { ...c, _id: String(c._id) };
    if (c.type === 'cartao') {
      const r = resumoCartao(conta, txs, transfers, hoje);
      return { ...conta, ...r, faturas: r.faturas.slice(-8) };
    }
    return { ...conta, saldo: saldoConta(conta, txs, transfers, hoje) };
  });
}
