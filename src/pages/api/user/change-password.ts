import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import bcrypt from 'bcryptjs';
import { authOptions } from '@/lib/nextauth-config';
import { connectDB } from '@/utils/mongodb';
import User from '@/lib/models/User';

/**
 * POST /api/user/change-password  { currentPassword, newPassword }
 *
 * - Quem já tem senha precisa informar a atual.
 * - Quem só entra com o Google (sem senha) pode CRIAR uma senha,
 *   e passa a poder entrar também com e-mail e senha.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ message: 'Método não permitido' });

  const session = await getServerSession(req, res, authOptions);
  if (!session?.user) return res.status(401).json({ message: 'Não autenticado' });

  const { currentPassword, newPassword } = req.body || {};
  if (typeof newPassword !== 'string' || newPassword.length < 8) {
    return res.status(400).json({ message: 'A nova senha precisa ter pelo menos 8 caracteres' });
  }
  if (newPassword.length > 100) {
    return res.status(400).json({ message: 'Senha muito longa' });
  }

  try {
    await connectDB();
    const user: any = await (User as any).findById((session.user as any).id);
    if (!user) return res.status(404).json({ message: 'Usuário não encontrado' });

    const jaTinhaSenha = Boolean(user.password);
    if (jaTinhaSenha) {
      const ok = typeof currentPassword === 'string' && (await bcrypt.compare(currentPassword, user.password));
      if (!ok) return res.status(400).json({ message: 'Senha atual incorreta' });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();
    return res.status(200).json({ message: jaTinhaSenha ? 'Senha alterada com sucesso' : 'Senha criada! Agora você também pode entrar com e-mail e senha.' });
  } catch (error: any) {
    console.error('❌ Erro ao trocar senha:', error);
    return res.status(500).json({ message: 'Erro ao alterar a senha' });
  }
}
