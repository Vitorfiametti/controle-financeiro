import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/nextauth-config';
import connectDB from '@/lib/mongodb';
import Fornecedor from '@/lib/models/Fornecedor';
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
        const fornecedores = await (Fornecedor as any).find({ userId: userId })
          .lean();
        
        // Garantir que sempre tem o campo 'name'
        const mapped = fornecedores.map((f: any) => ({
          ...f,
          _id: f._id.toString(),
          name: f.name || f.nome || 'Sem nome',
        }));
        
        console.log('📦 Fornecedores:', mapped.length);
        
        return res.status(200).json(mapped);
      } catch (error: any) {
        console.error('❌ Erro ao buscar:', error);
        return res.status(500).json({ message: error.message });
      }

    case 'POST':
      try {
        const { name, nome, category, phone, email } = req.body;
        const fornecedorName = name || nome;

        if (!fornecedorName || !fornecedorName.trim()) {
          return res.status(400).json({ message: 'Nome é obrigatório' });
        }

        // Criar com AMBOS os campos para compatibilidade total
        const fornecedor = await (Fornecedor as any).create({
          userId: userId,
          name: fornecedorName.trim(),
          nome: fornecedorName.trim(), // Mesmo valor nos dois
          ...(category ? { category: String(category).trim() } : {}),
          ...(phone ? { phone: String(phone).trim() } : {}),
          ...(email ? { email: String(email).trim() } : {}),
        });

        // Retornar sempre com 'name'
        return res.status(201).json({
          _id: fornecedor._id.toString(),
          name: fornecedor.name || fornecedor.nome,
          userId: fornecedor.userId,
          createdAt: fornecedor.createdAt,
          updatedAt: fornecedor.updatedAt,
        });
      } catch (error: any) {
        console.error('❌ Erro ao criar:', error);
        return res.status(400).json({ 
          message: error.message || 'Erro ao criar fornecedor',
          error: error.toString()
        });
      }

    case 'PUT':
      try {
        const { id } = req.query;
        const { name, category, phone, email } = req.body;
        if (!id) return res.status(400).json({ message: 'ID é obrigatório' });
        if (!name || !String(name).trim()) return res.status(400).json({ message: 'Nome é obrigatório' });

        const atualizado = await (Fornecedor as any).findOneAndUpdate(
          { _id: id as string, userId },
          {
            name: String(name).trim(),
            nome: String(name).trim(),
            category: category ? String(category).trim() : undefined,
            phone: phone ? String(phone).trim() : undefined,
            email: email ? String(email).trim() : undefined,
          },
          { new: true, runValidators: true }
        );
        if (!atualizado) return res.status(404).json({ message: 'Não encontrado' });
        return res.status(200).json(atualizado);
      } catch (error: any) {
        return res.status(400).json({ message: error.message });
      }

    case 'DELETE':
      try {
        const { id } = req.query;

        if (!id) {
          return res.status(400).json({ message: 'ID é obrigatório' });
        }

        const usos = await contarUso('fornecedor', id as string, userId);
        if (usos > 0) {
          return res.status(409).json({ message: mensagemEmUso(usos, 'este fornecedor') });
        }

        const fornecedor = await (Fornecedor as any).findOneAndDelete({
          _id: id as string,
          userId: userId,
        });

        if (!fornecedor) {
          return res.status(404).json({ message: 'Não encontrado' });
        }

        return res.status(200).json({ message: 'Deletado com sucesso' });
      } catch (error: any) {
        console.error('❌ Erro ao deletar:', error);
        return res.status(400).json({ message: error.message });
      }

    default:
      res.setHeader('Allow', ['GET', 'POST', 'PUT', 'DELETE']);
      return res.status(405).end(`Método ${req.method} não permitido`);
  }
}