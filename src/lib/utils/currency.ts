/**
 * "Modo privado": quando ligado, todos os valores em R$ aparecem como "R$ •••••".
 * Quem liga/desliga é o PrivacyContext (src/context/PrivacyContext.tsx).
 */
let ocultarValores = false;

export const VALOR_OCULTO = 'R$ •••••';

export function setOcultarValores(valor: boolean) {
  ocultarValores = valor;
}

export function valoresOcultos() {
  return ocultarValores;
}

/**
 * Formata um número como moeda brasileira (R$).
 * Respeita o modo privado.
 */
export function formatCurrency(value: number): string {
  if (ocultarValores) return VALOR_OCULTO;
  return formatCurrencyVisivel(value);
}

/** Sempre mostra o valor (usar só onde não faz sentido esconder, ex.: campos de formulário) */
export function formatCurrencyVisivel(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

/**
 * Converte string de moeda para número
 */
export function parseCurrency(value: string): number {
  const cleaned = value.replace(/[^\d,-]/g, '').replace(',', '.');
  return parseFloat(cleaned) || 0;
}
