import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/nextauth-config';
import connectDB from '@/lib/mongodb';
import Goal from '@/lib/models/Goal';

/**
 * GET    /api/goals              -> lista metas
 * POST   /api/goals              -> cria meta { name, icon, targetAmount, deadline }
 * PUT    /api/goals?id=...       -> edita meta, ou { deposito: 100 } / { deposito: -50 }
 * DELETE /api/goals?id=...       -> exclui meta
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
        const metas = await (Goal as any).find({ userId }).sort({ createdAt: -1 }).lean();
        return res.status(200).json(metas);
      }

      case 'POST': {
        const { name, icon, targetAmount, deadline } = req.body;
        if (!name?.trim()) return res.status(400).json({ message: 'Nome é obrigatório' });
        const alvo = Number(targetAmount);
        if (!alvo || alvo <= 0) return res.status(400).json({ message: 'Valor da meta inválido' });
        const meta = await (Goal as any).create({
          userId,
          name: name.trim(),
          icon: icon || '🎯',
          targetAmount: alvo,
          deadline: deadline ? new Date(deadline + 'T12:00:00') : null,
        });
        return res.status(201).json(meta);
      }

      case 'PUT': {
        if (!id) return res.status(400).json({ message: 'ID é obrigatório' });
        const meta = await (Goal as any).findOne({ _id: id, userId });
        if (!meta) return res.status(404).json({ message: 'Meta não encontrada' });

        const { deposito, name, icon, targetAmount, deadline } = req.body;
        if (deposito !== undefined) {
          const v = Number(deposito);
          if (Number.isNaN(v) || v === 0) return res.status(400).json({ message: 'Valor inválido' });
          // Nunca deixa o valor guardado ficar negativo
          meta.currentAmount = Math.max(0, Math.round((meta.currentAmount + v) * 100) / 100);
        }
        if (name !== undefined) meta.name = String(name).trim();
        if (icon !== undefined) meta.icon = icon;
        if (targetAmount !== undefined) {
          const alvo = Number(targetAmount);
          if (!alvo || alvo <= 0) return res.status(400).json({ message: 'Valor da meta inválido' });
          meta.targetAmount = alvo;
        }
        if (deadline !== undefined) meta.deadline = deadline ? new Date(deadline + 'T12:00:00') : null;

        await meta.save();
        return res.status(200).json(meta);
      }

      case 'DELETE': {
        if (!id) return res.status(400).json({ message: 'ID é obrigatório' });
        const meta = await (Goal as any).findOneAndDelete({ _id: id, userId });
        if (!meta) return res.status(404).json({ message: 'Meta não encontrada' });
        return res.status(200).json({ message: 'Meta excluída' });
      }

      default:
        return res.status(405).json({ message: 'Método não permitido' });
    }
  } catch (error: any) {
    console.error('❌ Erro em metas:', error);
    return res.status(500).json({ message: error.message });
  }
}
