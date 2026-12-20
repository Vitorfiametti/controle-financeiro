import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/nextauth-config';
import connectDB from '@/lib/mongodb';
import Category from '@/lib/models/Category';
import PaymentMethod from '@/lib/models/PaymentMethod';

/**
 * POST /api/onboarding
 * Cria categorias e formas de pagamento padrão para quem está começando.
 * Só cria o que a pessoa ainda NÃO tem (pode clicar duas vezes sem duplicar nada).
 */
const CATEGORIAS_PADRAO = [
  { name: 'Mercado', type: 'despesa', icon: '🛒' },
  { name: 'Moradia', type: 'despesa', icon: '🏠' },
  { name: 'Contas da casa', type: 'despesa', icon: '💡' },
  { name: 'Transporte', type: 'despesa', icon: '🚗' },
  { name: 'Alimentação fora', type: 'despesa', icon: '🍔' },
  { name: 'Saúde', type: 'despesa', icon: '🏥' },
  { name: 'Educação', type: 'despesa', icon: '🎓' },
  { name: 'Lazer', type: 'despesa', icon: '🎮' },
  { name: 'Assinaturas', type: 'despesa', icon: '📱' },
  { name: 'Outras despesas', type: 'despesa', icon: '🧾' },
  { name: 'Salário', type: 'receita', icon: '💼' },
  { name: 'Renda extra', type: 'receita', icon: '💰' },
  { name: 'Rendimentos', type: 'receita', icon: '📈' },
  { name: 'Outras receitas', type: 'receita', icon: '🎁' },
] as const;

const FORMAS_PADRAO = ['Pix', 'Cartão de crédito', 'Cartão de débito', 'Dinheiro', 'Boleto'];

const chave = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ message: 'Método não permitido' });

  const session = await getServerSession(req, res, authOptions);
  if (!session?.user) return res.status(401).json({ message: 'Não autorizado' });

  await connectDB();
  const userId = (session.user as any).id;

  try {
    const [cats, formas] = await Promise.all([
      (Category as any).find({ userId }).lean(),
      (PaymentMethod as any).find({ userId }).lean(),
    ]);
    const temCat = new Set(cats.map((c: any) => `${c.type}|${chave(c.name || '')}`));
    const temForma = new Set(formas.map((f: any) => chave(f.name || '')));

    const novasCats = CATEGORIAS_PADRAO.filter((c) => !temCat.has(`${c.type}|${chave(c.name)}`)).map((c) => ({ ...c, userId }));
    const novasFormas = FORMAS_PADRAO.filter((n) => !temForma.has(chave(n))).map((name) => ({ name, userId }));

    if (novasCats.length) await (Category as any).insertMany(novasCats);
    if (novasFormas.length) await (PaymentMethod as any).insertMany(novasFormas);

    return res.status(201).json({ categorias: novasCats.length, formas: novasFormas.length });
  } catch (error: any) {
    console.error('❌ Erro no onboarding:', error);
    return res.status(500).json({ message: 'Erro ao criar os itens padrão' });
  }
}
