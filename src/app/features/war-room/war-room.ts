/** Espelho do contrato WarRoomDTO; valores indisponíveis não são convertidos em zero. */
export interface LojaWarRoom { readonly sapLoja: number; readonly nome: string; }
export interface CampanhaSalvar { readonly nome: string; readonly ativa: boolean; }
export interface EdicaoResumo {
  readonly id: number; readonly ano: number; readonly d0: string; readonly inicioComercial: string;
  readonly fimComercial: string; readonly diasAcompanhamento: number; readonly ativa: boolean;
}
export interface Campanha extends CampanhaSalvar { readonly id: number; readonly edicoes: readonly EdicaoResumo[]; }
export interface ChaveProduto { readonly sapLoja: number; readonly idProduto: number; }
export interface ProdutoParticipante extends ChaveProduto {
  readonly sku: string; readonly descricao: string; readonly secaoId: number | null; readonly grupoId: number | null;
  readonly subgrupoId: number | null; readonly unidade: string | null; readonly fracionavel: boolean;
  readonly multiplicador: number | null;
}
export interface Meta {
  readonly sapLoja: number; readonly faturamento: number | null; readonly unidades: number | null; readonly giro: number | null;
}
export interface MetaDia {
  readonly sapLoja: number; readonly diaRelativo: number; readonly faturamento: number | null; readonly unidades: number | null;
}
export interface ParametrosWarRoom {
  readonly minimoDiasObservados: number | null; readonly minimoAnosHistoricos: number | null;
  readonly prazoTransferenciaDias: number | null; readonly reservaDias: number | null;
  readonly toleranciaSobraUnidades: number | null; readonly toleranciaRupturaUnidades: number | null;
  readonly maximoDiasDefasagem: number | null;
}
export interface Edicao extends EdicaoResumo {
  readonly campanhaId: number; readonly nomeCampanha: string; readonly versao: number;
  readonly lojas: readonly LojaWarRoom[]; readonly produtos: readonly ProdutoParticipante[];
  readonly metas: readonly Meta[]; readonly metasDiarias: readonly MetaDia[]; readonly parametros: ParametrosWarRoom;
}
export interface EdicaoSalvar {
  readonly ano: number; readonly d0: string; readonly inicioComercial: string; readonly fimComercial: string;
  readonly diasAcompanhamento: number; readonly ativa: boolean; readonly versao: number | null;
  readonly lojas: readonly number[]; readonly classificacoes: readonly string[] | null;
  readonly skus: readonly string[] | null; readonly produtos: readonly ChaveProduto[] | null;
  readonly metas: readonly Meta[]; readonly metasDiarias: readonly MetaDia[]; readonly parametros: ParametrosWarRoom;
}
export interface PaginaWarRoom<T> { readonly itens: readonly T[]; readonly total: number; readonly pagina: number; readonly tamanho: number; }
export interface IndicadorWarRoom {
  readonly id: string; readonly titulo: string; readonly valor: number | null;
  readonly formato: string; readonly status: string; readonly motivo: string | null;
}
export interface PontoWarRoom {
  readonly diaRelativo: number; readonly data: string; readonly faturamento: number | null;
  readonly unidades: number | null; readonly giro: number | null; readonly status: string;
}
export interface SerieWarRoom {
  readonly id: string; readonly titulo: string; readonly tipo: string; readonly ano: number; readonly pontos: readonly PontoWarRoom[];
}
export interface GraficoWarRoom {
  readonly id: string; readonly titulo: string; readonly sapLoja: number | null; readonly series: readonly SerieWarRoom[];
}
export interface EstoqueLojaWarRoom {
  readonly sapLoja: number; readonly nome: string; readonly unidades: number | null; readonly estoque: number | null;
  readonly giro: number | null; readonly demandaProjetada: number | null; readonly status: string;
}
export interface DestaqueWarRoom {
  readonly sku: string; readonly descricao: string; readonly giro: number | null; readonly unidades: number | null;
  readonly estoque: number | null; readonly preco: number | null; readonly faturamento: number | null;
  readonly desvioGiro: number | null; readonly mediaDiaria: number | null; readonly cobertura: number | null;
  readonly sobraProjetada: number | null; readonly valorSobra: number | null; readonly desvioMeta: number | null;
  readonly acao: string | null; readonly risco: string; readonly lojas: readonly EstoqueLojaWarRoom[];
}
export interface TransferenciaWarRoom {
  readonly sku: string; readonly descricao: string; readonly sapOrigem: number; readonly origem: string;
  readonly sapDestino: number; readonly destino: string; readonly estoqueOrigem: number | null;
  readonly estoqueDestino: number | null; readonly giroOrigem: number | null; readonly giroDestino: number | null;
  readonly demandaOrigem: number | null; readonly demandaDestino: number | null; readonly quantidade: number | null;
  readonly estoqueOrigemApos: number | null; readonly estoqueDestinoApos: number | null;
  readonly potencialVenda: number | null; readonly prazoDias: number;
}
export interface AvisoWarRoom { readonly codigo: string; readonly mensagem: string; }
export interface AnaliseWarRoom {
  readonly edicaoId: number; readonly corte: string; readonly diasRestantes: number; readonly geradoEm: string;
  readonly atualizadoEm: string | null; readonly lojas: readonly LojaWarRoom[];
  readonly indicadores: readonly IndicadorWarRoom[]; readonly graficos: readonly GraficoWarRoom[];
  readonly positivos: readonly DestaqueWarRoom[]; readonly negativos: readonly DestaqueWarRoom[];
  readonly transferencias: readonly TransferenciaWarRoom[]; readonly avisos: readonly AvisoWarRoom[];
  readonly criterioComparacao: string; readonly metodoProjecao: string;
}
export type MetricaGrafico = 'faturamento' | 'unidades' | 'giro';
export interface FiltrosWarRoom {
  readonly corte: string; readonly dias: number; readonly inicio?: string | null;
  readonly lojas: readonly number[]; readonly comparacoes: readonly number[]; readonly classificacoes: readonly string[];
  readonly sku: string; readonly criterioLojas: 'TODAS' | 'SSS'; readonly criterioMix: 'COMPLETO' | 'COMUM';
  readonly visualizacao: 'GRUPO_LOJAS' | 'GRUPO' | 'LOJA'; readonly ranking: number;
  readonly ordenacao: 'GIRO' | 'ESTOQUE' | 'COBERTURA' | 'DESVIO' | 'FATURAMENTO' | 'RISCO';
}
