import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/nextauth-config';
import connectDB from '@/lib/mongodb';
import Account from '@/lib/models/Account';
import Transfer from '@/lib/models/Transfer';
import Transaction from '@/lib/models/Transaction';
import { contasComResumo } from '@/lib/services/contasComResumo';

/**
 * GET    /api/accounts            -> contas com saldo (ou fatura/limite, se cartão)
 * POST   /api/accounts            -> cria conta/cartão
 * PUT    /api/accounts?id=...     -> edita (ou arquiva: { archived: true })
 * DELETE /api/accounts?id=...     -> exclui (só se não tiver movimentos)
 */
const TIPOS = ['corrente', 'poupanca', 'carteira', 'cartao'];

function validarDia(v: any) {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 31 ? n : null;
}

/** Monta o objeto a salvar, validando os campos (usado no POST e no PUT) */
function montar(body: any, parcial: boolean): { dados?: any; erro?: string } {
  const dados: any = {};
  if (!parcial || body.name !== undefined) {
    const name = String(body.name || '').trim();
    if (!name) return { erro: 'Nome é obrigatório' };
    dados.name = name.slice(0, 40);
  }
  if (!parcial || body.type !== undefined) {
    if (!TIPOS.includes(body.type)) return { erro: 'Tipo inválido' };
    dados.type = body.type;
  }
  if (body.color !== undefined) dados.color = String(body.color).slice(0, 20);
  if (body.initialBalance !== undefined) {
    const v = Number(body.initialBalance || 0);
    if (Number.isNaN(v)) return { erro: 'Saldo inicial inválido' };
    dados.initialBalance = v;
  }
  if (body.creditLimit !== undefined) {
    const v = Number(body.creditLimit || 0);
    if (Number.isNaN(v) || v < 0) return { erro: 'Limite inválido' };
    dados.creditLimit = v;
  }
  if (body.closingDay !== undefined) dados.closingDay = validarDia(body.closingDay);
  if (body.dueDay !== undefined) dados.dueDay = validarDia(body.dueDay);
  if (body.archived !== undefined) dados.archived = Boolean(body.archived);

  if (dados.type === 'cartao' && (!dados.closingDay || !dados.dueDay)) {
    return { erro: 'Informe o dia de fechamento e o de vencimento do cartão (1 a 31)' };
  }
  return { dados };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user) return res.status(401).json({ message: 'Não autorizado' });

  await connectDB();
  const userId = (session.user as any).id;
  const { id } = req.query;

  try {
    switch (req.method) {
      case 'GET': {
        return res.status(200).json(await contasComResumo(userId));
      }

      case 'POST': {
        const { dados, erro } = montar(req.body || {}, false);
        if (erro) return res.status(400).json({ message: erro });
        const conta = await (Account as any).create({ ...dados, userId });
        return res.status(201).json(conta);
      }

      case 'PUT': {
        if (!id) return res.status(400).json({ message: 'ID é obrigatório' });
        const atual = await (Account as any).findOne({ _id: id, userId });
        if (!atual) return res.status(404).json({ message: 'Conta não encontrada' });
        const { dados, erro } = montar({ type: atual.type, closingDay: atual.closingDay, dueDay: atual.dueDay, ...req.body }, true);
        if (erro) return res.status(400).json({ message: erro });
        Object.assign(atual, dados);
        await atual.save();
        return res.status(200).json(atual);
      }

      case 'DELETE': {
        if (!id) return res.status(400).json({ message: 'ID é obrigatório' });
        const [nTx, nTr] = await Promise.all([
          (Transaction as any).countDocuments({ userId, account: id }),
          (Transfer as any).countDocuments({ userId, $or: [{ from: id }, { to: id }] }),
        ]);
        if (nTx + nTr > 0) {
          return res.status(409).json({
            message: `Esta conta tem ${nTx + nTr} movimento(s). Para não perder o histórico, arquive-a em vez de excluir.`,
          });
        }
        const r = await (Account as any).findOneAndDelete({ _id: id, userId });
        if (!r) return res.status(404).json({ message: 'Conta não encontrada' });
        return res.status(200).json({ message: 'Conta excluída' });
      }

      default:
        return res.status(405).json({ message: 'Método não permitido' });
    }
  } catch (error: any) {
    console.error('❌ Erro em contas:', error);
    return res.status(500).json({ message: error.message || 'Erro em contas' });
  }
}
