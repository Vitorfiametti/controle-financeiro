import { describe, it, expect } from 'vitest';
import { gerarCSV, interpretarCSV, lerValor, lerData } from '../csv';

describe('lerValor', () => {
  it('entende formatos brasileiros e americanos', () => {
    expect(lerValor('1.234,56')).toBe(1234.56);
    expect(lerValor('R$ 10,00')).toBe(10);
    expect(lerValor('-50')).toBe(-50);
    expect(lerValor('99.9')).toBe(99.9);
  });
});

describe('lerData', () => {
  it('aceita dd/mm/aaaa e aaaa-mm-dd', () => {
    expect(lerData('05/12/2026')).toBe('2026-12-05');
    expect(lerData('2026-12-05')).toBe('2026-12-05');
  });
  it('recusa data impossível', () => {
    expect(lerData('31/02/2026')).toBeNull();
    expect(lerData('ontem')).toBeNull();
  });
});

describe('CSV ida e volta', () => {
  it('o que é exportado pode ser importado igual', () => {
    const original = [
      { data: '2026-12-01', tipo: 'despesa' as const, valor: 1234.5, descricao: 'Mercado; semana "1"', categoria: 'Mercado', fornecedor: 'Super X', formaPagamento: 'Pix' },
      { data: '2026-12-05', tipo: 'receita' as const, valor: 5000, descricao: '', categoria: 'Salário', fornecedor: 'Empresa', formaPagamento: 'Conta' },
    ];
    const { linhas, erros } = interpretarCSV(gerarCSV(original));
    expect(erros).toEqual([]);
    expect(linhas).toEqual(original);
  });

  it('sem coluna Tipo, valor negativo vira despesa', () => {
    const { linhas } = interpretarCSV('Data,Valor,Descrição\n01/12/2026,-30,Uber\n02/12/2026,100,Pix');
    expect(linhas.map((l) => [l.tipo, l.valor])).toEqual([['despesa', 30], ['receita', 100]]);
    expect(linhas[0].categoria).toBe('Importado');
  });

  it('aponta linhas com erro sem travar as outras', () => {
    const { linhas, erros } = interpretarCSV('Data;Valor\n01/12/2026;10\nxx;20\n03/12/2026;abc');
    expect(linhas).toHaveLength(1);
    expect(erros).toHaveLength(2);
  });
});
