import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/nextauth-config';
import connectDB from '@/lib/mongodb';
import Account from '@/lib/models/Account';
import Transfer from '@/lib/models/Transfer';

/**
 * GET    /api/transfers           -> transferências e pagamentos de fatura
 * POST   /api/transfers           -> { from, to, amount, date: "AAAA-MM-DD", description?, faturaRef? }
 * DELETE /api/transfers?id=...
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user) return res.status(401).json({ message: 'Não autorizado' });

  await connectDB();
  const userId = (session.user as any).id;

  try {
    switch (req.method) {
      case 'GET': {
        const lista = await (Transfer as any)
          .find({ userId })
          .populate('from', 'name type color')
          .populate('to', 'name type color')
          .sort({ date: -1 })
          .limit(200)
          .lean();
        return res.status(200).json(lista);
      }

      case 'POST': {
        const { from, to, amount, date, description, faturaRef } = req.body || {};
        const valor = Number(amount);
        if (!from || !to || from === to) return res.status(400).json({ message: 'Escolha duas contas diferentes' });
        if (!valor || valor <= 0) return res.status(400).json({ message: 'Valor inválido' });
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) return res.status(400).json({ message: 'Data inválida' });
        if (faturaRef && !/^\d{4}-\d{2}$/.test(String(faturaRef))) return res.status(400).json({ message: 'Fatura inválida' });

        // As duas contas precisam ser do usuário
        const contas = await (Account as any).find({ _id: { $in: [from, to] }, userId }).lean();
        if (contas.length !== 2) return res.status(400).json({ message: 'Conta não encontrada' });
        const origem = contas.find((c: any) => String(c._id) === String(from));
        if (origem?.type === 'cartao') {
          return res.status(400).json({ message: 'Não dá para transferir saindo de um cartão de crédito' });
        }

        const t = await (Transfer as any).create({
          userId,
          from,
          to,
          amount: Math.round(valor * 100) / 100,
          date: new Date(date + 'T12:00:00'),
          description: String(description || '').slice(0, 200),
          faturaRef: faturaRef || null,
        });
        return res.status(201).json(t);
      }

      case 'DELETE': {
        const { id } = req.query;
        if (!id) return res.status(400).json({ message: 'ID é obrigatório' });
        const r = await (Transfer as any).findOneAndDelete({ _id: id, userId });
        if (!r) return res.status(404).json({ message: 'Transferência não encontrada' });
        return res.status(200).json({ message: 'Transferência excluída' });
      }

      default:
        return res.status(405).json({ message: 'Método não permitido' });
    }
  } catch (error: any) {
    console.error('❌ Erro em transferências:', error);
    return res.status(500).json({ message: error.message || 'Erro em transferências' });
  }
}
