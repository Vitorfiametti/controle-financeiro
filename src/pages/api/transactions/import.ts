import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/nextauth-config';
import connectDB from '@/lib/mongodb';
import Transaction from '@/lib/models/Transaction';
import Fornecedor from '@/lib/models/Fornecedor';
import PaymentMethod from '@/lib/models/PaymentMethod';
import Category from '@/lib/models/Category';
import type { LinhaCSV } from '@/lib/utils/csv';

/**
 * POST /api/transactions/import  { linhas: LinhaCSV[] }
 * O navegador já leu o CSV (lib/utils/csv.ts). Aqui só:
 *  1) procuramos categoria/fornecedor/forma de pagamento pelo nome
 *  2) criamos os que não existirem
 *  3) gravamos todas as transações de uma vez
 */
const LIMITE = 2000;

const chave = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

export const config = { api: { bodyParser: { sizeLimit: '2mb' } } };

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ message: 'Método não permitido' });

  const session = await getServerSession(req, res, authOptions);
  if (!session?.user) return res.status(401).json({ message: 'Não autorizado' });

  await connectDB();
  const userId = (session.user as any).id;

  const linhas: LinhaCSV[] = Array.isArray(req.body?.linhas) ? req.body.linhas : [];
  if (linhas.length === 0) return res.status(400).json({ message: 'Nenhuma linha para importar' });
  if (linhas.length > LIMITE) return res.status(400).json({ message: `Máximo de ${LIMITE} linhas por vez` });

  // Confere de novo no servidor (nunca confiar só no navegador)
  for (const [i, l] of linhas.entries()) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(l.data) || !(l.valor > 0) || !['receita', 'despesa'].includes(l.tipo)) {
      return res.status(400).json({ message: `Linha ${i + 1} inválida` });
    }
  }

  try {
    // Carrega o que o usuário já tem, num "dicionário" nome -> id
    const [cats, forns, formas] = await Promise.all([
      (Category as any).find({ userId }).lean(),
      (Fornecedor as any).find({ userId }).lean(),
      (PaymentMethod as any).find({ userId }).lean(),
    ]);
    const mapaCat = new Map<string, any>(cats.map((c: any) => [`${c.type}|${chave(c.name || '')}`, c._id]));
    const mapaForn = new Map<string, any>(forns.map((f: any) => [chave(f.name || f.nome || ''), f._id]));
    const mapaForma = new Map<string, any>(formas.map((p: any) => [chave(p.name || ''), p._id]));
    const criados = { categorias: 0, fornecedores: 0, formas: 0 };

    const docs = [];
    for (const l of linhas) {
      const kCat = `${l.tipo}|${chave(l.categoria)}`;
      if (!mapaCat.has(kCat)) {
        const c = await (Category as any).create({ userId, name: l.categoria.trim(), type: l.tipo, icon: '📥' });
        mapaCat.set(kCat, c._id);
        criados.categorias++;
      }
      const kForn = chave(l.fornecedor);
      if (!mapaForn.has(kForn)) {
        const f = await (Fornecedor as any).create({ userId, name: l.fornecedor.trim() });
        mapaForn.set(kForn, f._id);
        criados.fornecedores++;
      }
      const kForma = chave(l.formaPagamento);
      if (!mapaForma.has(kForma)) {
        const p = await (PaymentMethod as any).create({ userId, name: l.formaPagamento.trim() });
        mapaForma.set(kForma, p._id);
        criados.formas++;
      }

      docs.push({
        userId,
        type: l.tipo,
        amount: Math.round(l.valor * 100) / 100,
        date: new Date(l.data + 'T12:00:00'),
        description: String(l.descricao || '').slice(0, 500),
        category: mapaCat.get(kCat),
        fornecedor: mapaForn.get(kForn),
        paymentMethod: mapaForma.get(kForma),
        tags: [{ text: 'importado', color: '#64748b' }],
      });
    }

    const inseridas = await (Transaction as any).insertMany(docs);
    return res.status(201).json({ importadas: inseridas.length, criados });
  } catch (error: any) {
    console.error('❌ Erro ao importar:', error);
    return res.status(500).json({ message: error.message || 'Erro ao importar' });
  }
}
