import type { VendaProdutoResumo } from './vendas-produtos';

export type NivelHierarquia = 'secao' | 'grupo' | 'subgrupo';

interface SelecaoHierarquia {
  readonly chave: string;
  readonly rotulo: string;
}

export type FiltrosHierarquiaVendas = Readonly<Partial<Record<NivelHierarquia, SelecaoHierarquia>>>;

const NIVEIS: readonly NivelHierarquia[] = ['secao', 'grupo', 'subgrupo'];

export interface ResumoHierarquiaVendas {
  readonly chave: string;
  readonly chaves: Readonly<Record<NivelHierarquia, string>>;
  readonly secao: string;
  readonly grupo: string;
  readonly subgrupo: string;
  readonly valorLiquido: number;
  readonly percentual: number | null;
}

export function resumirHierarquiaVendas(
  vendas: readonly VendaProdutoResumo[],
): readonly ResumoHierarquiaVendas[] {
  const grupos = new Map<string, ResumoHierarquiaVendas>();
  const total = vendas.reduce((soma, venda) => soma + venda.valorTotalLiquido, 0);

  for (const venda of vendas) {
    const { secao, grupo, subgrupo, chaves } = obterHierarquia(venda);
    const chave = chaves.subgrupo;
    const valorLiquido = (grupos.get(chave)?.valorLiquido ?? 0) + venda.valorTotalLiquido;
    grupos.set(chave, { chave, chaves, secao, grupo, subgrupo, valorLiquido, percentual: null });
  }

  return Array.from(grupos.values(), (grupo) => ({
    ...grupo,
    percentual: total === 0 ? null : (grupo.valorLiquido / total) * 100,
  }));
}

export function alternarFiltroHierarquia(
  filtros: FiltrosHierarquiaVendas,
  nivel: NivelHierarquia,
  resumo: ResumoHierarquiaVendas,
): FiltrosHierarquiaVendas {
  const novos = { ...filtros };
  if (novos[nivel]?.chave === resumo.chaves[nivel]) {
    delete novos[nivel];
  } else {
    novos[nivel] = { chave: resumo.chaves[nivel], rotulo: resumo[nivel] };
  }
  return novos;
}

export function filtrarVendasPorHierarquia(
  vendas: readonly VendaProdutoResumo[],
  filtros: FiltrosHierarquiaVendas,
): readonly VendaProdutoResumo[] {
  const niveisAtivos = NIVEIS.filter((nivel) => filtros[nivel] !== undefined);
  if (niveisAtivos.length === 0) {
    return vendas;
  }
  return vendas.filter((venda) => {
    const { chaves } = obterHierarquia(venda);
    return niveisAtivos.every((nivel) => filtros[nivel]?.chave === chaves[nivel]);
  });
}

function obterHierarquia(venda: VendaProdutoResumo) {
  const secao = venda.secaoNome?.trim() || 'Sem secao';
  const grupo = venda.grupoNome?.trim() || 'Sem grupo';
  const subgrupo = venda.subgrupoNome?.trim() || 'Sem subgrupo';
  const identidadeSecao = [venda.secaoId ?? null, secao];
  const identidadeGrupo = [...identidadeSecao, venda.grupoId ?? null, grupo];
  // Inclui os niveis pais para distinguir grupos e subgrupos homonimos.
  const chaves = {
    secao: JSON.stringify(identidadeSecao),
    grupo: JSON.stringify(identidadeGrupo),
    subgrupo: JSON.stringify([...identidadeGrupo, venda.subgrupoId ?? null, subgrupo]),
  };
  return { secao, grupo, subgrupo, chaves };
}
