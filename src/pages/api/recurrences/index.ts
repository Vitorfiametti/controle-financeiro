import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/nextauth-config';
import connectDB from '@/lib/mongodb';
import Recurrence from '@/lib/models/Recurrence';
import '@/lib/models/Fornecedor';
import '@/lib/models/PaymentMethod';
import '@/lib/models/Category';

/**
 * GET    /api/recurrences            -> lista as recorrências do usuário
 * PUT    /api/recurrences?id=...     -> altera valor, descrição ou pausa/reativa
 * DELETE /api/recurrences?id=...     -> encerra (as transações já criadas continuam)
 * (A criação acontece no POST /api/transactions com "recorrente: true")
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user) return res.status(401).json({ message: 'Não autorizado' });

  await connectDB();
  const userId = (session.user as any).id;
  const { id } = req.query;

  try {
    switch (req.method) {
      case 'GET': {
        const lista = await (Recurrence as any)
          .find({ userId })
          .populate('fornecedor', 'name nome')
          .populate('paymentMethod', 'name nome')
          .populate('category', 'name type icon')
          .sort({ active: -1, dayOfMonth: 1 })
          .lean();
        return res.status(200).json(lista);
      }

      case 'PUT': {
        if (!id) return res.status(400).json({ message: 'ID é obrigatório' });
        const { amount, description, active } = req.body;
        const update: any = {};
        if (amount !== undefined) {
          const v = Number(amount);
          if (Number.isNaN(v) || v <= 0) return res.status(400).json({ message: 'Valor inválido' });
          update.amount = v;
        }
        if (description !== undefined) update.description = String(description);
        if (active !== undefined) {
          update.active = Boolean(active);
          // Ao reativar, começa a contar de hoje (não cria os meses em que ficou pausada)
          if (update.active) update.startDate = new Date();
        }

        const r = await (Recurrence as any).findOneAndUpdate({ _id: id, userId }, update, { new: true });
        if (!r) return res.status(404).json({ message: 'Recorrência não encontrada' });
        return res.status(200).json(r);
      }

      case 'DELETE': {
        if (!id) return res.status(400).json({ message: 'ID é obrigatório' });
        const r = await (Recurrence as any).findOneAndDelete({ _id: id, userId });
        if (!r) return res.status(404).json({ message: 'Recorrência não encontrada' });
        return res.status(200).json({ message: 'Recorrência encerrada' });
      }

      default:
        return res.status(405).json({ message: 'Método não permitido' });
    }
  } catch (error: any) {
    console.error('❌ Erro em recorrências:', error);
    return res.status(500).json({ message: error.message });
  }
}
