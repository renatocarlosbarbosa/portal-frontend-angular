export type TipoComparacao = 'ANO_ANTERIOR' | 'MES_ANTERIOR' | 'SEMANA_ANTERIOR';
export type TendenciaIndicador = 'positivo' | 'negativo' | 'neutro';
export type TipoValorIndicador = 'moeda' | 'inteiro' | 'decimal' | 'percentual' | 'meta';

export interface DashboardComercial {
  readonly cards: readonly CardIndicador[];
  readonly graficos: GraficosComerciais;
  readonly tabela: readonly LinhaResumoLoja[];
  readonly ultimaAtualizacao: string;
  readonly tempoConsultaMs: number;
}

export interface CardIndicador {
  readonly id: string;
  readonly titulo: string;
  readonly tipoValor: TipoValorIndicador;
  readonly valorAtual: number;
  readonly valorComparativo: number;
  readonly crescimentoPercentual: number;
  readonly icone: string;
  readonly tendencia: TendenciaIndicador;
  readonly sparkline: readonly number[];
  readonly meta: number;
  readonly realizadoMeta: number;
}

export interface GraficosComerciais {
  readonly evolucaoVendas: readonly SerieTemporal[];
  readonly evolucaoTicketMedio: readonly SerieTemporal[];
  readonly evolucaoAtendimentos: readonly SerieTemporal[];
  readonly evolucaoPa: readonly SerieTemporal[];
  readonly vendasPorHora: readonly HeatmapPonto[];
  readonly rankingLojas: readonly RankingValor[];
  readonly participacaoVendas: readonly DonutValor[];
  readonly formaPagamento: readonly DonutValor[];
  readonly comparativoAnoAtualAnterior: readonly BarraComparativa[];
  readonly evolucaoMensal: readonly PontoSerie[];
  readonly metaRealizado: readonly BulletValor[];
  readonly produtosMaisVendidos: readonly ProdutoTop[];
}

export interface SerieTemporal {
  readonly nome: string;
  readonly pontos: readonly PontoSerie[];
}

export interface PontoSerie {
  readonly categoria: string;
  readonly valor: number;
}

export interface HeatmapPonto {
  readonly diaSemana: string;
  readonly hora: number;
  readonly valor: number;
}

export interface RankingValor {
  readonly label: string;
  readonly valor: number;
  readonly percentual: number;
}

export interface DonutValor {
  readonly label: string;
  readonly valor: number;
  readonly percentual: number;
}

export interface BarraComparativa {
  readonly categoria: string;
  readonly atual: number;
  readonly anterior: number;
}

export interface BulletValor {
  readonly label: string;
  readonly meta: number;
  readonly realizado: number;
}

export interface ProdutoTop {
  readonly codigoSap: string;
  readonly descricao: string;
  readonly quantidade: number;
  readonly valor: number;
}

export interface LinhaResumoLoja {
  readonly loja: string;
  readonly shopping: string;
  readonly cidade: string;
  readonly marca: string;
  readonly valorVenda: number;
  readonly meta: number;
  readonly percentualMeta: number;
  readonly anoAnterior: number;
  readonly crescimentoAnoAnterior: number;
  readonly ticketMedio: number;
  readonly pa: number;
  readonly atendimentos: number;
  readonly margem: number;
  readonly lucro: number;
  readonly variacao: number;
  readonly ranking: number;
}

export interface FiltrosDashboardComercial {
  readonly dataInicial: string;
  readonly dataFinal: string;
  readonly comparacao: TipoComparacao;
  readonly sapLoja?: string | null;
  readonly shopping?: string | null;
  readonly cidade?: string | null;
  readonly marca?: string | null;
}
