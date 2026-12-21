import { compararVendasPorLoja } from './vendas-produtos-comparacao';

describe('Escala de vendas por produto entre lojas', () => {
  it('posiciona o menor saldo em vermelho, o intermediário em amarelo e o maior em verde', () => {
    const quantidades = { a: 10, b: 20, c: 30, d: 40, e: 50 };
    const cores = compararVendasPorLoja(quantidades, Object.keys(quantidades));
    expect(Object.values(cores).map(cor => cor?.nivel)).toEqual([0, 25, 50, 75, 100]);
    expect(cores['a']?.descricao).toBe('Menor quantidade vendida entre as lojas exibidas');
    expect(cores['c']?.descricao).toBe('Quantidade vendida intermediária entre as lojas exibidas');
    expect(cores['e']?.descricao).toBe('Maior quantidade vendida entre as lojas exibidas');
  });

  it('usa a proporção das quantidades e compara cada produto de forma independente', () => {
    const cores = compararVendasPorLoja({ a: 0, b: 10, c: 90, d: 100 }, ['a', 'b', 'c', 'd']);
    expect(Object.values(cores).map(cor => cor?.nivel)).toEqual([0, 10, 90, 100]);
    const outroProduto = compararVendasPorLoja({ a: 20, b: 5 }, ['a', 'b']);
    expect(outroProduto['a']?.nivel).toBe(100);
    expect(outroProduto['b']?.nivel).toBe(0);
  });

  it('atribui o mesmo tom a empates nos extremos e nas quantidades intermediárias', () => {
    const cores = compararVendasPorLoja({ a: 0, b: 0, c: 50, d: 50, e: 100, f: 100 }, ['a', 'b', 'c', 'd', 'e', 'f']);
    expect(cores['a']?.nivel).toBe(cores['b']?.nivel);
    expect(cores['c']?.nivel).toBe(cores['d']?.nivel);
    expect(cores['e']?.nivel).toBe(cores['f']?.nivel);
  });

  it('mantém campos neutros quando não há diferença ou lojas suficientes', () => {
    expect(compararVendasPorLoja({ a: 5, b: 5 }, ['a', 'b'])).toEqual({});
    expect(compararVendasPorLoja({}, ['a', 'b'])).toEqual({});
    expect(compararVendasPorLoja({ a: 5 }, ['a'])).toEqual({});
    expect(compararVendasPorLoja({}, [])).toEqual({});
    expect(compararVendasPorLoja({ a: 5, b: NaN }, ['a', 'b'])).toEqual({});
  });

  it('considera lojas sem venda como zero e aceita frações e devoluções nas quantidades', () => {
    const cores = compararVendasPorLoja({ a: -2.5, b: 2.5, oculta: 1000 }, ['a', 'b', 'sem-venda']);
    expect(cores['a']?.nivel).toBe(0);
    expect(cores['sem-venda']?.nivel).toBe(50);
    expect(cores['b']?.nivel).toBe(100);
    expect(cores['oculta']).toBeUndefined();
    const semVenda = compararVendasPorLoja({ a: 10 }, ['a', 'b']);
    expect(semVenda['b']?.nivel).toBe(0);
    expect(semVenda['a']?.nivel).toBe(100);
  });
});
