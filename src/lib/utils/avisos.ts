/**
 * Avisos do sininho 🔔 (funções puras, sem banco).
 * Cada aviso tem um "id" estável: quando a pessoa marca como lido,
 * ele só volta se a situação mudar (ex.: orçamento passou de 80% para 100%).
 */

export type NivelAviso = 'alerta' | 'atencao' | 'info';

export interface Aviso {
  id: string;
  nivel: NivelAviso;
  icone: string;
  titulo: string;
  detalhe: string;
  valor?: number; // formatado na tela (respeita o "esconder valores")
  href: string;
  data?: string; // ISO, para ordenar
}

interface Entrada {
  transactions: any[];
  categories: any[];
  goals: any[];
  accounts: any[]; // já com saldo (contas) e aPagar (cartões), como a API de contas devolve
  hoje?: Date;
}

const nomeDe = (v: any) => (v && typeof v === 'object' ? v.name || v.nome : '') || '';
const idDe = (v: any) => (v && typeof v === 'object' ? String(v._id) : v ? String(v) : '');

function diasEntre(hoje: Date, data: Date) {
  const a = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const b = new Date(data.getFullYear(), data.getMonth(), data.getDate());
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

const quando = (dias: number) => (dias === 0 ? 'hoje' : dias === 1 ? 'amanhã' : dias < 0 ? `há ${-dias} dia(s)` : `em ${dias} dias`);

export function gerarAvisos({ transactions, categories, goals, accounts, hoje = new Date() }: Entrada): Aviso[] {
  const avisos: Aviso[] = [];

  // 1) Contas que vencem nos próximos 3 dias (lançamentos de despesa com data futura ou de hoje)
  transactions.forEach((t) => {
    if (t.type !== 'despesa' || t.isInvestmentTransfer) return;
    const d = new Date(t.date);
    const dias = diasEntre(hoje, d);
    if (dias < 0 || dias > 3) return;
    // Compras no cartão aparecem na fatura, não como conta a vencer
    const conta = accounts.find((a) => a._id === idDe(t.account));
    if (conta?.type === 'cartao') return;
    if (dias === 0 && d <= hoje) return; // já aconteceu hoje
    avisos.push({
      id: `venc-${t._id}`,
      nivel: dias <= 1 ? 'atencao' : 'info',
      icone: '📅',
      titulo: `Vence ${quando(dias)}: ${nomeDe(t.fornecedor) || t.description || nomeDe(t.category) || 'conta'}`,
      detalhe: nomeDe(t.category) || 'Contas a pagar',
      valor: t.amount,
      href: '/contas',
      data: d.toISOString(),
    });
  });

  // 2) Faturas de cartão
  accounts
    .filter((c) => c.type === 'cartao' && !c.archived && c.aPagar)
    .forEach((c) => {
      const f = c.aPagar;
      const restante = Math.max((f.total || 0) - (f.pago || 0), 0);
      if (restante <= 0.005) return;
      const dias = diasEntre(hoje, new Date(f.vencimento));
      if (f.status === 'vencida') {
        avisos.push({
          id: `fatura-${c._id}-${f.ref}-vencida`,
          nivel: 'alerta',
          icone: '💳',
          titulo: `Fatura do ${c.name} vencida`,
          detalhe: `Venceu ${quando(dias)} · registre o pagamento`,
          valor: restante,
          href: '/contas-e-cartoes',
          data: new Date(f.vencimento).toISOString(),
        });
      } else if (dias <= 5) {
        avisos.push({
          id: `fatura-${c._id}-${f.ref}-vence`,
          nivel: dias <= 1 ? 'atencao' : 'info',
          icone: '💳',
          titulo: `Fatura do ${c.name} vence ${quando(dias)}`,
          detalhe: 'Fatura fechada',
          valor: restante,
          href: '/contas-e-cartoes',
          data: new Date(f.vencimento).toISOString(),
        });
      }
    });

  // 3) Saldo negativo em conta
  accounts
    .filter((c) => c.type !== 'cartao' && !c.archived && (c.saldo || 0) < -0.005)
    .forEach((c) => {
      avisos.push({
        id: `saldo-${c._id}`,
        nivel: 'alerta',
        icone: '🏦',
        titulo: `${c.name} está no negativo`,
        detalhe: 'Saldo da conta abaixo de zero',
        valor: c.saldo,
        href: '/contas-e-cartoes',
      });
    });

  // 4) Orçamento do mês (80% e 100%)
  const mesAtual = `${hoje.getFullYear()}-${hoje.getMonth()}`;
  const gastoPorCategoria = new Map<string, number>();
  transactions.forEach((t) => {
    if (t.type !== 'despesa' || t.isInvestmentTransfer) return;
    const d = new Date(t.date);
    if (`${d.getFullYear()}-${d.getMonth()}` !== mesAtual || d > hoje) return;
    const k = idDe(t.category);
    gastoPorCategoria.set(k, (gastoPorCategoria.get(k) || 0) + t.amount);
  });
  const chaveMes = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
  categories
    .filter((c) => c.type === 'despesa' && c.budget > 0)
    .forEach((c) => {
      const gasto = gastoPorCategoria.get(String(c._id)) || 0;
      const pct = (gasto / c.budget) * 100;
      if (pct >= 100) {
        avisos.push({
          id: `orc-${c._id}-${chaveMes}-100`,
          nivel: 'alerta',
          icone: '🎯',
          titulo: `Orçamento de ${c.name} ${gasto > c.budget ? 'estourado' : 'esgotado'}`,
          detalhe: `${pct.toFixed(0)}% do limite usado este mês`,
          valor: gasto,
          href: '/dashboard',
        });
      } else if (pct >= 80) {
        avisos.push({
          id: `orc-${c._id}-${chaveMes}-80`,
          nivel: 'atencao',
          icone: '🎯',
          titulo: `${c.name}: ${pct.toFixed(0)}% do orçamento usado`,
          detalhe: 'Restam',
          valor: c.budget - gasto,
          href: '/dashboard',
        });
      }
    });

  // 5) Metas com prazo chegando (30 dias) ou já vencido
  goals.forEach((g) => {
    if (!g.deadline || g.currentAmount >= g.targetAmount) return;
    const dias = diasEntre(hoje, new Date(g.deadline));
    if (dias > 30) return;
    avisos.push({
      id: `meta-${g._id}-${dias < 0 ? 'vencida' : 'perto'}`,
      nivel: dias < 0 ? 'atencao' : 'info',
      icone: '🏁',
      titulo: dias < 0 ? `O prazo da meta "${g.name}" passou` : `Meta "${g.name}": prazo ${quando(dias)}`,
      detalhe: 'Faltam',
      valor: g.targetAmount - g.currentAmount,
      href: '/metas',
    });
  });

  const peso: Record<NivelAviso, number> = { alerta: 0, atencao: 1, info: 2 };
  // Mais graves primeiro; no mesmo nível, os que têm data (vencimentos) antes, do mais próximo ao mais distante
  return avisos.sort(
    (a, b) =>
      peso[a.nivel] - peso[b.nivel] ||
      (a.data ? 0 : 1) - (b.data ? 0 : 1) ||
      (a.data || '').localeCompare(b.data || '')
  );
}
