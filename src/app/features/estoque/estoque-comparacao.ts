export type ModoCoresEstoque = 'menor-vermelho' | 'menor-verde';

export interface DestaqueEstoqueLoja {
  /** Posicao na escala: 0 = vermelho, 100 = verde. */
  readonly nivel: number;
  readonly descricao: string;
}

export function compararEstoquesPorLoja(
  quantidades: Readonly<Record<string, number>>,
  lojas: readonly string[],
  modo: ModoCoresEstoque,
): Readonly<Partial<Record<string, DestaqueEstoqueLoja>>> {
  // Ausencia de registro nao comprova saldo zero. Zeros informados participam normalmente.
  const saldos = lojas.map(loja => ({ loja, quantidade: quantidades[loja] }))
    .filter(saldo => Number.isFinite(saldo.quantidade));
  if (saldos.length < 2) return {};

  const menor = Math.min(...saldos.map(saldo => saldo.quantidade));
  const maior = Math.max(...saldos.map(saldo => saldo.quantidade));
  if (menor === maior) return {};

  const destaques: Partial<Record<string, DestaqueEstoqueLoja>> = {};
  for (const { loja, quantidade } of saldos) {
    const proporcao = (quantidade - menor) / (maior - menor);
    const nivelNormal = Math.round(proporcao * 100);
    const nivel = modo === 'menor-vermelho' ? nivelNormal : 100 - nivelNormal;
    const posicao = quantidade === menor ? 'Menor estoque'
      : quantidade === maior ? 'Maior estoque' : 'Estoque intermediário';
    destaques[loja] = {
      nivel,
      descricao: `${posicao} entre as lojas exibidas`,
    };
  }
  return destaques;
}
