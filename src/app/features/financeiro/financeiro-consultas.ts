export interface ExtratoResumoFiltros {
  readonly dataInicial: string;
  readonly dataFinal: string;
  readonly sapLoja?: string | null;
  readonly tipoLancamentoId?: string | number | null;
  readonly classificacao?: string | null;
  readonly historico?: string | null;
  readonly natureza?: string | null;
  readonly tipoNome?: string;
}

export interface ExtratoResumo {
  readonly sapLoja: string;
  readonly tipoLancamentoId: number | null;
  readonly tipoLancamentoNome: string;
  readonly entradas: number;
  readonly saidas: number;
  readonly saldo: number;
}

export interface FluxoCaixaOrigemDiario {
  readonly dataEvento: string;
  readonly sapLoja: string | null;
  readonly contaBancariaId: number | null;
  readonly tipoEvento: 'PREVISTO' | 'REALIZADO' | string;
  readonly entradas: number;
  readonly saidas: number;
  readonly saldoDia: number;
  readonly saldoAcumulado: number;
}

export interface ContaFinanceiraOrigem {
  readonly tipoTitulo: 'PAGAR' | 'RECEBER' | string;
  readonly origemTabela: string;
  readonly origemChave: string;
  readonly sapLoja: string;
  readonly idMovimentacao: number | null;
  readonly idFinanceiro: number | null;
  readonly numeroParcela: number | null;
  readonly idFormaPagamento: number | null;
  readonly descricaoFormaPagamento: string | null;
  readonly valorParcela: number;
  readonly operadoraCartao: string | null;
  readonly bandeiraCartao: string | null;
  readonly numeroParcelasCartao: number | null;
  readonly tipoCartao: string | null;
  readonly dataVencimento: string;
  readonly dataHoraTransacaoCartao: string | null;
}

export interface ConciliacaoExtratoOrigem {
  readonly origemTabela: string;
  readonly origemChave: string;
  readonly sapLoja: string;
  readonly numeroConta: string | null;
  readonly numeroBanco: string | null;
  readonly idTransacao: string | null;
  readonly tipoTransacao: string | null;
  readonly dataTransacao: string;
  readonly historicoTransacao: string | null;
  readonly valorTransacao: number;
  readonly dataHoraImportacao: string | null;
  readonly tipoLancamentoId: number | null;
  readonly tipoLancamentoNome: string | null;
  readonly categoriaFinanceiraId: number | null;
  readonly categoriaFinanceiraNome: string | null;
  readonly origemClassificacao: string | null;
  readonly classificacaoObservacao: string | null;
  readonly dataHoraVinculacao: string | null;
}

export interface TipoLancamentoBancario {
  readonly id: number;
  readonly nome: string;
  readonly natureza: 'ENTRADA' | 'SAIDA' | 'AMBOS' | string;
  readonly categoriaFinanceiraId: number | null;
  readonly categoriaFinanceiraNome: string | null;
  readonly ativo: boolean;
}

export interface CategoriaFinanceira {
  readonly id: number;
  readonly codigo: string | null;
  readonly nome: string;
  readonly tipo: 'RECEITA' | 'DESPESA' | string;
  readonly dreLinha: string | null;
  readonly ativa: boolean;
}

export interface ExtratoBancarioRateio {
  readonly id: number | null;
  readonly idExtratoBancario: number | null;
  readonly tipoLancamentoId: number | null;
  readonly tipoLancamentoNome: string | null;
  readonly descricao: string | null;
  readonly valor: number;
  readonly observacao: string | null;
}

export interface SalvarRateioExtratoItemRequest {
  readonly tipoLancamentoId: number;
  readonly descricao?: string | null;
  readonly valor: number;
  readonly observacao?: string | null;
}

export interface SalvarRateioExtratoRequest {
  readonly usuario?: string | null;
  readonly itens: readonly SalvarRateioExtratoItemRequest[];
}

export interface AtualizarClassificacaoExtratoRequest {
  readonly origemTabela: string;
  readonly origemChave: string;
  readonly tipoLancamentoId: number | null;
  readonly categoriaFinanceiraId?: number | null;
  readonly observacao?: string | null;
  readonly usuario?: string | null;
}

export interface AtualizarClassificacaoExtratoLoteRequest {
  readonly origemChaves: readonly string[];
  readonly tipoLancamentoId: number | null;
  readonly categoriaFinanceiraId?: number | null;
  readonly observacao?: string | null;
  readonly usuario?: string | null;
}

export interface ConciliacaoCartaoOrigem {
  readonly origemTabela: string;
  readonly origemChave: string;
  readonly dataVenda: string;
  readonly dataRecebimento: string | null;
  readonly dataVencimento: string | null;
  readonly statusOrigem: string | null;
  readonly modalidade: string | null;
  readonly tipo: string | null;
  readonly bandeira: string | null;
  readonly numeroParcelas: number | null;
  readonly parcela: number | null;
  readonly nsuCv: string | null;
  readonly tid: string | null;
  readonly numeroPedido: string | null;
  readonly numeroAutorizacao: string | null;
  readonly numeroEstabelecimento: string | null;
  readonly nomeEstabelecimento: string | null;
  readonly cnpj: string | null;
  readonly valorBruto: number;
  readonly valorBrutoAtualizado: number;
  readonly taxaMdr: number;
  readonly valorMdr: number;
  readonly valorLiquido: number;
  readonly dataCancelamento: string | null;
  readonly valorCancelado: string | null;
}

export interface IndicadorFinanceiro {
  readonly tipoEvento: 'PREVISTO' | 'REALIZADO' | string;
  readonly entradas: number;
  readonly saidas: number;
  readonly resultado: number;
  readonly quantidadeEntradas: number;
  readonly quantidadeSaidas: number;
}

export interface FinanceiroConsultasPainel {
  readonly fluxo: readonly FluxoCaixaOrigemDiario[];
  readonly contas: readonly ContaFinanceiraOrigem[];
  readonly extratos: readonly ConciliacaoExtratoOrigem[];
  readonly cartoes: readonly ConciliacaoCartaoOrigem[];
  readonly indicadores: readonly IndicadorFinanceiro[];
}

export const PAINEL_FINANCEIRO_VAZIO: FinanceiroConsultasPainel = {
  fluxo: [],
  contas: [],
  extratos: [],
  cartoes: [],
  indicadores: [],
};
