import { describe, expect, it } from 'vitest';

import type { VendaProdutoResumo } from './vendas-produtos';
import { alternarFiltroHierarquia, filtrarVendasPorHierarquia, resumirHierarquiaVendas,
  type FiltrosHierarquiaVendas } from './vendas-produtos-resumo';

function venda(campos: Partial<VendaProdutoResumo> = {}): VendaProdutoResumo {
  return {
    sapLoja: '101260', dataMovimentacao: '2026-10-13', idProduto: 1,
    codigoSap: null, descricaoProduto: 'Trufa', ncm: null, unidade: 'UN',
    quantidade: 1, valorTotalBruto: 100, valorDesconto: 0, valorTotalLiquido: 100,
    secaoId: 1, secaoNome: 'Chocolates', grupoId: 10, grupoNome: 'Trufas',
    subgrupoId: 100, subgrupoNome: 'Tradicionais', ...campos,
  };
}

describe('Resumo da hierarquia dos produtos exibidos', () => {
  const vendas = [
    venda(),
    venda({ sapLoja: '101261', valorTotalLiquido: 50 }),
    venda({ idProduto: 2, grupoId: 20, grupoNome: 'Barras', subgrupoId: 200,
      subgrupoNome: 'Ao leite', valorTotalLiquido: 50 }),
  ];

  it('consolida lojas e dias e reconcilia valores e percentuais com o total exibido', () => {
    const resumo = resumirHierarquiaVendas([
      ...vendas, venda({ dataMovimentacao: '2026-10-12', valorTotalLiquido: 50 }),
    ]);
    expect(resumo).toHaveLength(2);
    expect(resumo.find((item) => item.grupo === 'Trufas')?.valorLiquido).toBe(200);
    expect(resumo.reduce((soma, item) => soma + item.valorLiquido, 0)).toBe(250);
    expect(resumo.reduce((soma, item) => soma + (item.percentual ?? 0), 0)).toBeCloseTo(100);
  });

  it('usa somente os registros da loja exibida', () => {
    const resumo = resumirHierarquiaVendas(vendas.filter((item) => item.sapLoja === '101261'));
    expect(resumo).toHaveLength(1);
    expect(resumo[0].valorLiquido).toBe(50);
    expect(resumo[0].percentual).toBe(100);
  });

  it('recalcula o denominador para o conjunto de produtos exibido', () => {
    const resumo = resumirHierarquiaVendas(vendas.filter((item) => item.idProduto === 2));
    expect(resumo).toHaveLength(1);
    expect(resumo[0].grupo).toBe('Barras');
    expect(resumo[0].valorLiquido).toBe(50);
    expect(resumo[0].percentual).toBe(100);
  });

  it('nao mistura subgrupos homonimos de grupos diferentes', () => {
    const resumo = resumirHierarquiaVendas([venda(), venda({ grupoId: 20, grupoNome: 'Barras' })]);
    expect(resumo).toHaveLength(2);
  });

  it('mantem os valores de produtos sem hierarquia e trata total zero ou lista vazia', () => {
    const resumo = resumirHierarquiaVendas([venda({ secaoId: null, secaoNome: null,
      grupoId: null, grupoNome: null, subgrupoId: null, subgrupoNome: null,
      valorTotalLiquido: 0 })]);
    expect(resumo[0]).toMatchObject({ secao: 'Sem secao', grupo: 'Sem grupo',
      subgrupo: 'Sem subgrupo', valorLiquido: 0, percentual: null });
    expect(resumirHierarquiaVendas([])).toEqual([]);
  });
});

describe('Filtros por clique na hierarquia', () => {
  const vendas = [
    venda({ secaoNome: 'LINHA' }),
    venda({ secaoNome: 'LINHA', idProduto: 2, grupoId: 20, grupoNome: 'Barras' }),
    venda({ secaoId: 2, secaoNome: 'PRESENTE', idProduto: 3 }),
  ];
  const resumo = resumirHierarquiaVendas(vendas)[0];

  it.each(['secao', 'grupo', 'subgrupo'] as const)(
    'aplica e desfaz o filtro de %s com o segundo clique', (nivel) => {
      const filtro = alternarFiltroHierarquia({}, nivel, resumo);
      const exibidas = filtrarVendasPorHierarquia(vendas, filtro);
      expect(exibidas).toHaveLength(nivel === 'secao' ? 2 : 1);
      const removido = alternarFiltroHierarquia(filtro, nivel, resumo);
      expect(filtrarVendasPorHierarquia(vendas, removido)).toBe(vendas);
      expect(filtro[nivel]).toBeDefined();
    },
  );

  it('combina filtros e remove apenas o nivel clicado', () => {
    let filtros: FiltrosHierarquiaVendas = alternarFiltroHierarquia({}, 'secao', resumo);
    filtros = alternarFiltroHierarquia(filtros, 'grupo', resumo);
    expect(filtrarVendasPorHierarquia(vendas, filtros)).toHaveLength(1);
    filtros = alternarFiltroHierarquia(filtros, 'grupo', resumo);
    expect(filtrarVendasPorHierarquia(vendas, filtros)).toHaveLength(2);
    expect(filtros.secao).toBeDefined();
  });

  it('recalcula valores e percentuais com a loja e o conjunto ja consultados', () => {
    const consultadas = [vendas[0], venda({ sapLoja: '101261', secaoNome: 'LINHA' }), vendas[2]]
      .filter((item) => item.sapLoja === '101260');
    const filtro = alternarFiltroHierarquia({}, 'secao', resumo);
    const exibidas = filtrarVendasPorHierarquia(consultadas, filtro);
    expect(exibidas).toEqual([vendas[0]]);
    const resultado = resumirHierarquiaVendas(exibidas);
    expect(resultado[0].valorLiquido).toBe(100);
    expect(resultado[0].percentual).toBe(100);
  });

  it('nao mistura grupos ou subgrupos iguais de secoes diferentes', () => {
    for (const nivel of ['grupo', 'subgrupo'] as const) {
      const filtro = alternarFiltroHierarquia({}, nivel, resumo);
      expect(filtrarVendasPorHierarquia(vendas, filtro)).toEqual([vendas[0]]);
    }
  });

  it('permite filtrar produtos sem hierarquia e desfazer sem alterar os dados consultados', () => {
    const semHierarquia = venda({ secaoId: null, secaoNome: null, grupoId: null, grupoNome: null,
      subgrupoId: null, subgrupoNome: null });
    const consultadas = [semHierarquia, ...vendas];
    const linha = resumirHierarquiaVendas([semHierarquia])[0];
    const filtro = alternarFiltroHierarquia({}, 'subgrupo', linha);
    expect(filtrarVendasPorHierarquia(consultadas, filtro)).toEqual([semHierarquia]);
    expect(filtrarVendasPorHierarquia(consultadas, {})).toBe(consultadas);
    expect(consultadas).toHaveLength(4);
  });
});
