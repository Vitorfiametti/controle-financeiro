import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/nextauth-config';
import connectDB from '@/lib/mongodb';
import Category from '@/lib/models/Category';
import { contarUso, mensagemEmUso } from '@/lib/services/emUso';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  const session = await getServerSession(req, res, authOptions);

  if (!session?.user) {
    return res.status(401).json({ message: 'Não autorizado' });
  }

  await connectDB();

  const userId = (session.user as any).id;

  switch (req.method) {
    case 'GET':
      try {
        const categories = await (Category as any).find({ userId: userId })
          .sort({ name: 1 })
          .lean();
        
        return res.status(200).json(categories);
      } catch (error: any) {
        console.error('❌ Erro ao buscar categorias:', error);
        return res.status(500).json({ message: error.message });
      }

    case 'POST':
      try {
        const { name, type, icon } = req.body;

        if (!name || !name.trim()) {
          return res.status(400).json({ message: 'Nome é obrigatório' });
        }

        const category = await (Category as any).create({
          userId: userId,
          name: name.trim(),
          type: type || 'despesa',
          icon: icon || '💰'
        });

        return res.status(201).json(category);
      } catch (error: any) {
        console.error('❌ Erro ao criar categoria:', error);
        return res.status(400).json({ message: error.message });
      }

    case 'PUT':
      // Atualiza nome, ícone, tipo e/ou orçamento (limite mensal) de uma categoria.
      // Só altera os campos enviados.
      try {
        const { id } = req.query;
        if (!id) {
          return res.status(400).json({ message: 'ID é obrigatório' });
        }

        const { name, icon, type, budget } = req.body;
        const update: any = {};

        if (name !== undefined) {
          if (!String(name).trim()) return res.status(400).json({ message: 'Nome é obrigatório' });
          update.name = String(name).trim();
        }
        if (icon !== undefined) update.icon = String(icon);
        if (type !== undefined) {
          if (!['receita', 'despesa'].includes(type)) return res.status(400).json({ message: 'Tipo inválido' });
          update.type = type;
        }
        if (budget !== undefined) {
          // null ou vazio = remover o limite
          if (budget === null || budget === '') update.budget = null;
          else {
            const v = Number(budget);
            if (Number.isNaN(v) || v < 0) return res.status(400).json({ message: 'Orçamento inválido' });
            update.budget = v;
          }
        }

        const category = await (Category as any).findOneAndUpdate(
          { _id: id as string, userId: userId },
          update,
          { new: true }
        );

        if (!category) {
          return res.status(404).json({ message: 'Categoria não encontrada' });
        }

        return res.status(200).json(category);
      } catch (error: any) {
        console.error('❌ Erro ao atualizar categoria:', error);
        return res.status(400).json({ message: error.message });
      }

    case 'DELETE':
      try {
        const { id } = req.query;

        if (!id) {
          return res.status(400).json({ message: 'ID é obrigatório' });
        }

        const usos = await contarUso('category', id as string, userId);
        if (usos > 0) {
          return res.status(409).json({ message: mensagemEmUso(usos, 'esta categoria') });
        }

        const category = await (Category as any).findOneAndDelete({
          _id: id as string,
          userId: userId,
        });

        if (!category) {
          return res.status(404).json({ message: 'Categoria não encontrada' });
        }

        return res.status(200).json({ message: 'Categoria deletada com sucesso' });
      } catch (error: any) {
        console.error('❌ Erro ao deletar categoria:', error);
        return res.status(400).json({ message: error.message });
      }

    default:
      res.setHeader('Allow', ['GET', 'POST', 'PUT', 'DELETE']);
      return res.status(405).end(`Método ${req.method} não permitido`);
  }
}