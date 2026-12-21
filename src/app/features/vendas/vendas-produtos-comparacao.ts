export interface DestaqueVendaLoja {
  /** Escala fixa: 0 = vermelho, 50 = amarelo, 100 = verde. */
  readonly nivel: number;
  readonly descricao: string;
}

export function compararVendasPorLoja(
  quantidades: Readonly<Record<string, number>>,
  lojas: readonly string[],
): Readonly<Partial<Record<string, DestaqueVendaLoja>>> {
  // A consulta cobre todo o periodo: ausencia de venda corresponde a quantidade zero.
  const vendas = lojas.map(loja => ({ loja, quantidade: quantidades[loja] ?? 0 }))
    .filter(venda => Number.isFinite(venda.quantidade));
  if (vendas.length < 2) return {};

  const menor = Math.min(...vendas.map(venda => venda.quantidade));
  const maior = Math.max(...vendas.map(venda => venda.quantidade));
  if (menor === maior) return {};

  const destaques: Partial<Record<string, DestaqueVendaLoja>> = {};
  for (const { loja, quantidade } of vendas) {
    const posicao = quantidade === menor ? 'Menor quantidade vendida'
      : quantidade === maior ? 'Maior quantidade vendida' : 'Quantidade vendida intermediária';
    destaques[loja] = {
      nivel: Math.round((quantidade - menor) / (maior - menor) * 100),
      descricao: `${posicao} entre as lojas exibidas`,
    };
  }
  return destaques;
}
