import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/nextauth-config';
import connectDB from '@/lib/mongodb';
import Transaction from '@/lib/models/Transaction';
import Category from '@/lib/models/Category';
import Goal from '@/lib/models/Goal';
import '@/lib/models/Fornecedor';
import { contasComResumo } from '@/lib/services/contasComResumo';
import { gerarAvisos } from '@/lib/utils/avisos';

/** GET /api/avisos -> lista de avisos do sininho (vencimentos, faturas, orçamento, metas, saldo negativo) */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ message: 'Método não permitido' });

  const session = await getServerSession(req, res, authOptions);
  if (!session?.user) return res.status(401).json({ message: 'Não autorizado' });

  await connectDB();
  const userId = (session.user as any).id;

  try {
    const hoje = new Date();
    // Só o que interessa aos avisos: do início do mês até 3 dias para frente
    const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    const daquiA4Dias = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 4);

    const [transactions, categories, goals, accounts] = await Promise.all([
      (Transaction as any)
        .find({ userId, type: 'despesa', date: { $gte: inicioMes, $lt: daquiA4Dias } })
        .populate('fornecedor', 'name nome')
        .populate('category', 'name')
        .lean(),
      (Category as any).find({ userId, type: 'despesa', budget: { $gt: 0 } }).lean(),
      (Goal as any).find({ userId, deadline: { $ne: null } }).lean(),
      contasComResumo(userId, hoje),
    ]);

    // categoria populada -> volta para o id, que é o que o cálculo do orçamento compara
    const txs = transactions.map((t: any) => ({ ...t, _id: String(t._id), account: t.account ? String(t.account) : null }));

    return res.status(200).json(gerarAvisos({ transactions: txs, categories, goals, accounts, hoje }));
  } catch (error: any) {
    console.error('❌ Erro nos avisos:', error);
    return res.status(500).json({ message: 'Erro ao carregar avisos' });
  }
}
