import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/nextauth-config';
import { connectDB } from '@/utils/mongodb';
import User from '@/lib/models/User';

/**
 * GET /api/user/me  -> dados básicos da conta (nome, e-mail, como faz login, desde quando)
 * PUT /api/user/me  -> altera o nome { name } e/ou preferências { ocultarValores }
 *
 * O e-mail não pode ser alterado aqui: ele é o "login" da conta
 * (inclusive para quem entra com o Google).
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user) return res.status(401).json({ message: 'Não autenticado' });

  await connectDB();
  const userId = (session.user as any).id;

  try {
    if (req.method === 'GET') {
      const user: any = await (User as any).findById(userId).lean();
      if (!user) return res.status(404).json({ message: 'Usuário não encontrado' });
      return res.status(200).json({
        name: user.name,
        email: user.email,
        temSenha: Boolean(user.password),
        temGoogle: Boolean(user.googleId),
        criadoEm: user.createdAt,
        ocultarValores: Boolean(user.preferences?.ocultarValores),
      });
    }

    if (req.method === 'PUT') {
      // Só a preferência de esconder valores
      if (req.body?.ocultarValores !== undefined && req.body?.name === undefined) {
        const ocultar = Boolean(req.body.ocultarValores);
        await (User as any).findByIdAndUpdate(userId, { 'preferences.ocultarValores': ocultar });
        return res.status(200).json({ ocultarValores: ocultar });
      }

      const name = String(req.body?.name || '').trim();
      if (name.length < 2 || name.length > 80) {
        return res.status(400).json({ message: 'O nome deve ter entre 2 e 80 caracteres' });
      }
      await (User as any).findByIdAndUpdate(userId, { name });
      return res.status(200).json({ message: 'Nome atualizado', name });
    }

    return res.status(405).json({ message: 'Método não permitido' });
  } catch (error: any) {
    console.error('❌ Erro em /api/user/me:', error);
    return res.status(500).json({ message: 'Erro ao processar a solicitação' });
  }
}
