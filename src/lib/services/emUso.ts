import Transaction from '@/lib/models/Transaction';
import Recurrence from '@/lib/models/Recurrence';

/**
 * Quantos lançamentos e recorrências usam uma categoria, fornecedor ou forma de pagamento.
 * Usado para NÃO deixar excluir algo que ainda está em uso
 * (senão esses lançamentos ficariam "sem categoria" e quebrariam telas e gráficos).
 */
export async function contarUso(
  campo: 'category' | 'fornecedor' | 'paymentMethod',
  id: string,
  userId: string
): Promise<number> {
  const filtro = { [campo]: id, userId };
  const [tx, rec] = await Promise.all([
    (Transaction as any).countDocuments(filtro),
    (Recurrence as any).countDocuments(filtro),
  ]);
  return tx + rec;
}

export function mensagemEmUso(qtd: number, oQue: string) {
  return `Não dá para excluir: ${oQue} está em uso em ${qtd} lançamento(s). Edite ou exclua esses lançamentos antes (ou apenas renomeie).`;
}
