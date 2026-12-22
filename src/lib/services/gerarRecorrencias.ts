import Recurrence from '@/lib/models/Recurrence';
import Transaction from '@/lib/models/Transaction';
import { competencia, fimDeHoje, ocorrenciasPendentes } from '@/lib/utils/recorrencia';

/**
 * Cria as transações das recorrências que já "venceram" até hoje.
 *
 * Como a Vercel não fica rodando o tempo todo, não existe um "robô" que
 * cria o aluguel no dia 5. Em vez disso, toda vez que o usuário abre o
 * sistema (GET /api/transactions), esta função confere o que falta criar.
 * O índice único (recurrenceId + competencia) impede duplicar o mesmo mês.
 */
export async function gerarRecorrencias(userId: string): Promise<number> {
  const recorrencias = await (Recurrence as any).find({ userId, active: true }).lean();
  if (recorrencias.length === 0) return 0;

  const ate = fimDeHoje();
  const novas: any[] = [];

  for (const r of recorrencias) {
    const existentes = await (Transaction as any)
      .find({ recurrenceId: r._id }, { competencia: 1 })
      .lean();
    const jaGeradas = new Set<string>(existentes.map((t: any) => t.competencia));

    const datas = ocorrenciasPendentes(new Date(r.startDate), r.dayOfMonth, ate, jaGeradas, r.endDate);
    for (const d of datas) {
      novas.push({
        userId,
        fornecedor: r.fornecedor,
        paymentMethod: r.paymentMethod,
        category: r.category,
        account: r.account || null,
        type: r.type,
        amount: r.amount,
        date: d,
        description: r.description ? `${r.description} (recorrente)` : 'Lançamento recorrente',
        tags: r.tags || [],
        recurrenceId: r._id,
        competencia: competencia(d),
      });
    }
  }

  if (novas.length === 0) return 0;

  try {
    // ordered:false = se uma der "duplicada" (outra aba já criou), as outras continuam
    const result = await (Transaction as any).insertMany(novas, { ordered: false });
    return result.length;
  } catch (err: any) {
    if (err?.code === 11000 || err?.writeErrors) return err?.insertedDocs?.length ?? 0;
    throw err;
  }
}
