import { compararEstoquesPorLoja } from './estoque-comparacao';

describe('Comparação de estoque entre lojas', () => {
  it('compara por produto e inclui os saldos intermediários na escala proporcional', () => {
    const destaques = compararEstoquesPorLoja({ a: 3, b: 12, c: 7 }, ['a', 'b', 'c'], 'menor-vermelho');
    expect(destaques['a']).toMatchObject({ nivel: 0, descricao: 'Menor estoque entre as lojas exibidas' });
    expect(destaques['b']).toMatchObject({ nivel: 100, descricao: 'Maior estoque entre as lojas exibidas' });
    expect(destaques['c']).toMatchObject({ nivel: 44, descricao: 'Estoque intermediário entre as lojas exibidas' });
    const outroProduto = compararEstoquesPorLoja({ a: 20, b: 4 }, ['a', 'b'], 'menor-vermelho');
    expect(outroProduto['a']?.nivel).toBe(100);
    expect(outroProduto['b']?.nivel).toBe(0);
  });

  it('inverte as cores mantendo a identificação de menor e maior saldo', () => {
    const destaques = compararEstoquesPorLoja({ a: 3, b: 12 }, ['a', 'b'], 'menor-verde');
    expect(destaques['a']).toMatchObject({ nivel: 100, descricao: 'Menor estoque entre as lojas exibidas' });
    expect(destaques['b']).toMatchObject({ nivel: 0, descricao: 'Maior estoque entre as lojas exibidas' });
  });

  it('destaca todas as lojas empatadas nos extremos', () => {
    const destaques = compararEstoquesPorLoja({ a: 0, b: 10, c: 0, d: 10 }, ['a', 'b', 'c', 'd'], 'menor-vermelho');
    expect(destaques['a']?.nivel).toBe(0);
    expect(destaques['c']?.nivel).toBe(0);
    expect(destaques['b']?.nivel).toBe(100);
    expect(destaques['d']?.nivel).toBe(100);
  });


  it('usa a distancia entre os saldos e inverte tambem todos os tons intermediarios', () => {
    const saldos = { a: 0, b: 10, c: 50, d: 90, e: 100 };
    const lojas = Object.keys(saldos);
    const normal = compararEstoquesPorLoja(saldos, lojas, 'menor-vermelho');
    const invertida = compararEstoquesPorLoja(saldos, lojas, 'menor-verde');
    expect(lojas.map(loja => normal[loja]?.nivel)).toEqual([0, 10, 50, 90, 100]);
    expect(lojas.map(loja => invertida[loja]?.nivel)).toEqual([100, 90, 50, 10, 0]);
    expect(normal['c']?.descricao).toBe('Estoque intermediário entre as lojas exibidas');
    expect(invertida['c']?.descricao).toBe(normal['c']?.descricao);
    expect(compararEstoquesPorLoja({ a: 0, b: 25, c: 25, d: 100 }, ['a', 'b', 'c', 'd'], 'menor-vermelho')['b']?.nivel).toBe(25);
    expect(compararEstoquesPorLoja({ a: 0, b: 25, c: 25, d: 100 }, ['a', 'b', 'c', 'd'], 'menor-vermelho')['c']?.nivel).toBe(25);
    const fracionado = { a: 0, b: 1, c: 8 };
    const tomNormal = compararEstoquesPorLoja(fracionado, ['a', 'b', 'c'], 'menor-vermelho')['b']!.nivel;
    const tomInvertido = compararEstoquesPorLoja(fracionado, ['a', 'b', 'c'], 'menor-verde')['b']!.nivel;
    expect(tomNormal + tomInvertido).toBe(100);
  });

  it('mantém neutralidade com quantidades iguais ou sem duas lojas para comparar', () => {
    expect(compararEstoquesPorLoja({ a: 5, b: 5 }, ['a', 'b'], 'menor-vermelho')).toEqual({});
    expect(compararEstoquesPorLoja({ a: 0, b: 0 }, ['a', 'b'], 'menor-verde')).toEqual({});
    expect(compararEstoquesPorLoja({ a: 5 }, ['a'], 'menor-vermelho')).toEqual({});
    expect(compararEstoquesPorLoja({}, [], 'menor-vermelho')).toEqual({});
  });

  it('considera zeros, negativos e casas decimais, sem transformar ausência de registro em zero', () => {
    const destaques = compararEstoquesPorLoja({ a: -2.5, b: 0, c: 0.75 }, ['a', 'b', 'c', 'd'], 'menor-vermelho');
    expect(destaques['a']?.nivel).toBe(0);
    expect(destaques['c']?.nivel).toBe(100);
    expect(destaques['b']?.nivel).toBe(77);
    expect(destaques['d']).toBeUndefined();
    expect(compararEstoquesPorLoja({ a: 5 }, ['a', 'ausente'], 'menor-vermelho')).toEqual({});
  });

  it('compara somente lojas exibidas e ignora saldos inválidos', () => {
    const destaques = compararEstoquesPorLoja({ a: 1, b: 5, oculta: 1000, invalida: NaN }, ['a', 'b', 'invalida'], 'menor-vermelho');
    expect(destaques['b']?.nivel).toBe(100);
    expect(destaques['oculta']).toBeUndefined();
    expect(destaques['invalida']).toBeUndefined();
    expect(compararEstoquesPorLoja({ a: 1, b: 5 }, ['b'], 'menor-vermelho')).toEqual({});
  });
});
