/**
 * Funções "puras" (sem banco de dados) usadas por parcelamento e recorrências.
 * Por serem puras, dá para testar fácil (veja src/lib/utils/__tests__).
 */

/** Competência no formato "AAAA-MM" (ex.: "2026-12") */
export function competencia(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${date.getFullYear()}-${m}`;
}

/**
 * Data de um mês específico respeitando o "dia de vencimento".
 * Se o mês não tiver aquele dia (ex.: dia 31 em fevereiro), usa o último dia do mês.
 * Sempre ao meio-dia, para não "voltar um dia" por causa do fuso horário.
 */
export function dataNoMes(ano: number, mes: number, dia: number): Date {
  const ultimoDia = new Date(ano, mes + 1, 0).getDate();
  return new Date(ano, mes, Math.min(dia, ultimoDia), 12, 0, 0);
}

/** Soma N meses mantendo o dia (com o ajuste de fim de mês acima) */
export function somarMeses(base: Date, meses: number, dia = base.getDate()): Date {
  const alvo = new Date(base.getFullYear(), base.getMonth() + meses, 1);
  return dataNoMes(alvo.getFullYear(), alvo.getMonth(), dia);
}

/**
 * Divide um valor total em N parcelas com centavos corretos.
 * Ex.: 100 em 3x = [33.34, 33.33, 33.33] (a diferença vai para a 1ª parcela).
 */
export function dividirParcelas(total: number, n: number): number[] {
  const totalCentavos = Math.round(total * 100);
  const base = Math.floor(totalCentavos / n);
  const resto = totalCentavos - base * n;
  return Array.from({ length: n }, (_, i) => (base + (i === 0 ? resto : 0)) / 100);
}

/**
 * Quais datas uma recorrência ainda precisa gerar até a data "ate".
 * - inicio: data da primeira ocorrência
 * - dia: dia do mês em que ela acontece
 * - jaGeradas: competências ("AAAA-MM") que já existem
 * - fim: (opcional) não gera depois desta data
 */
export function ocorrenciasPendentes(
  inicio: Date,
  dia: number,
  ate: Date,
  jaGeradas: Set<string>,
  fim?: Date | null
): Date[] {
  const datas: Date[] = [];
  let i = 0;
  // limite de segurança: no máximo 10 anos de meses
  while (i < 120) {
    const d = somarMeses(new Date(inicio.getFullYear(), inicio.getMonth(), 1), i, dia);
    if (d > ate) break;
    if (fim && d > fim) break;
    if (d >= dataNoMes(inicio.getFullYear(), inicio.getMonth(), inicio.getDate()) && !jaGeradas.has(competencia(d))) {
      datas.push(d);
    }
    i++;
  }
  return datas;
}

/** Fim do dia de hoje (23:59:59) */
export function fimDeHoje(agora = new Date()): Date {
  return new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), 23, 59, 59, 999);
}
