/**
 * Leitura e escrita de CSV no padrão brasileiro (Excel em português):
 * separador ";" , vírgula como decimal e datas dd/mm/aaaa.
 */

export const CABECALHO_CSV = ['Data', 'Tipo', 'Valor', 'Descrição', 'Categoria', 'Fornecedor', 'Forma de pagamento'];

export interface LinhaCSV {
  data: string; // AAAA-MM-DD
  tipo: 'receita' | 'despesa';
  valor: number;
  descricao: string;
  categoria: string;
  fornecedor: string;
  formaPagamento: string;
}

/** Coloca aspas quando o texto tem ; " ou quebra de linha */
function celula(v: string | number): string {
  const s = String(v ?? '');
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function gerarCSV(linhas: LinhaCSV[]): string {
  const corpo = linhas.map((l) => {
    const [a, m, d] = l.data.split('-');
    return [
      `${d}/${m}/${a}`,
      l.tipo === 'receita' ? 'Receita' : 'Despesa',
      l.valor.toFixed(2).replace('.', ','),
      l.descricao,
      l.categoria,
      l.fornecedor,
      l.formaPagamento,
    ]
      .map(celula)
      .join(';');
  });
  // ﻿ faz o Excel abrir os acentos corretamente
  return '﻿' + [CABECALHO_CSV.join(';'), ...corpo].join('\r\n');
}

/** Quebra o texto em linhas e colunas respeitando aspas */
export function lerTabela(texto: string): string[][] {
  const t = texto.replace(/^﻿/, '');
  const primeira = t.split(/\r?\n/)[0] || '';
  const sep = (primeira.match(/;/g) || []).length >= (primeira.match(/,/g) || []).length ? ';' : ',';

  const linhas: string[][] = [];
  let linha: string[] = [];
  let atual = '';
  let aspas = false;

  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) {
      if (c === '"' && t[i + 1] === '"') {
        atual += '"';
        i++;
      } else if (c === '"') aspas = false;
      else atual += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) {
      linha.push(atual);
      atual = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      linha.push(atual);
      if (linha.some((x) => x.trim() !== '')) linhas.push(linha);
      linha = [];
      atual = '';
    } else atual += c;
  }
  linha.push(atual);
  if (linha.some((x) => x.trim() !== '')) linhas.push(linha);
  return linhas;
}

/** "1.234,56" / "1234.56" / "-50" / "R$ 10,00" -> número */
export function lerValor(v: string): number {
  let s = (v || '').replace(/[R$\s]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  return Number(s);
}

/** "31/12/2026" ou "2026-12-31" -> "2026-12-31" (ou null se inválida) */
export function lerData(v: string): string | null {
  const s = (v || '').trim();
  let a: number, m: number, d: number;
  let r = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (r) [d, m, a] = [Number(r[1]), Number(r[2]), Number(r[3])];
  else if ((r = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) [a, m, d] = [Number(r[1]), Number(r[2]), Number(r[3])];
  else return null;
  const dt = new Date(a, m - 1, d);
  if (dt.getFullYear() !== a || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

const normalizar = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

/**
 * Converte o CSV em lançamentos. Aceita o mesmo formato que o "Exportar".
 * Colunas obrigatórias: Data e Valor. Se não houver "Tipo", valor negativo = despesa.
 */
export function interpretarCSV(texto: string): { linhas: LinhaCSV[]; erros: string[] } {
  const tabela = lerTabela(texto);
  if (tabela.length < 2) return { linhas: [], erros: ['Arquivo vazio ou sem linhas de dados'] };

  const cab = tabela[0].map(normalizar);
  const col = (...nomes: string[]) => cab.findIndex((c) => nomes.includes(c));
  const iData = col('data');
  const iTipo = col('tipo');
  const iValor = col('valor');
  const iDesc = col('descricao', 'historico', 'observacao');
  const iCat = col('categoria');
  const iForn = col('fornecedor', 'estabelecimento');
  const iForma = col('forma de pagamento', 'pagamento', 'conta');

  if (iData < 0 || iValor < 0) {
    return { linhas: [], erros: ['O arquivo precisa ter as colunas "Data" e "Valor" na primeira linha'] };
  }

  const linhas: LinhaCSV[] = [];
  const erros: string[] = [];

  tabela.slice(1).forEach((l, idx) => {
    const n = idx + 2; // número da linha no arquivo
    const data = lerData(l[iData]);
    const bruto = lerValor(l[iValor]);
    if (!data) return erros.push(`Linha ${n}: data inválida ("${l[iData] ?? ''}")`);
    if (!bruto || Number.isNaN(bruto)) return erros.push(`Linha ${n}: valor inválido ("${l[iValor] ?? ''}")`);

    let tipo: 'receita' | 'despesa' = bruto < 0 ? 'despesa' : 'receita';
    if (iTipo >= 0 && l[iTipo]?.trim()) {
      const t = normalizar(l[iTipo]);
      if (t.startsWith('rec') || t === 'entrada' || t === 'credito') tipo = 'receita';
      else if (t.startsWith('desp') || t === 'saida' || t === 'debito') tipo = 'despesa';
      else return erros.push(`Linha ${n}: tipo deve ser Receita ou Despesa ("${l[iTipo]}")`);
    }

    linhas.push({
      data,
      tipo,
      valor: Math.abs(bruto),
      descricao: (iDesc >= 0 ? l[iDesc] : '')?.trim() || '',
      categoria: (iCat >= 0 ? l[iCat] : '')?.trim() || 'Importado',
      fornecedor: (iForn >= 0 ? l[iForn] : '')?.trim() || 'Não informado',
      formaPagamento: (iForma >= 0 ? l[iForma] : '')?.trim() || 'Não informado',
    });
  });

  return { linhas, erros };
}
