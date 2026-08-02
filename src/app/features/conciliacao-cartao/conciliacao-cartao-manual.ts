export interface RecebimentoAdquirente {
  readonly origemTabela: string;
  readonly origemChave: string;
  readonly dataVenda: string | null;
  readonly dataRecebimento: string | null;
  readonly dataVencimento: string | null;
  readonly adquirente: string | null;
  readonly estabelecimento: string | null;
  readonly modalidade: string | null;
  readonly bandeira: string | null;
  readonly nsu: string | null;
  readonly lote: string | null;
  readonly valorBruto: number;
  readonly valorTaxa: number;
  readonly valorLiquido: number;
  readonly quantidadeTransacoes: number | null;
  readonly situacao: string;
  readonly compatibilidade: string;
}

export interface LancamentoExtratoConciliacao {
  readonly idExtratoBancario: number;
  readonly dataLancamento: string | null;
  readonly sapLoja: string | null;
  readonly banco: string | null;
  readonly conta: string | null;
  readonly historico: string | null;
  readonly documento: string | null;
  readonly valorCredito: number;
  readonly origemImportacao: string | null;
  readonly situacao: string;
  readonly compatibilidade: string;
}

export interface ValidacaoConciliacao {
  readonly quantidadeRecebimentosAdquirente: number;
  readonly quantidadeLancamentosExtrato: number;
  readonly valorTotalAdquirente: number;
  readonly valorTotalExtrato: number;
  readonly diferenca: number;
  readonly percentualDiferenca: number;
  readonly conciliacaoPermitida: boolean;
  readonly exigeJustificativa: boolean;
  readonly mensagem: string;
}

export interface ConciliacaoManualRequest {
  readonly recebimentosAdquirenteIds: readonly string[];
  readonly lancamentosExtratoIds: readonly number[];
  readonly observacao?: string | null;
  readonly justificativaDiferenca?: string | null;
  readonly usuarioResponsavel?: string | null;
}

export interface ConciliacaoManualResponse {
  readonly conciliacaoId: number;
  readonly tipo: string;
  readonly status: string;
  readonly quantidadeRecebimentosAdquirente: number;
  readonly quantidadeLancamentosExtrato: number;
  readonly valorTotalAdquirente: number;
  readonly valorTotalExtrato: number;
  readonly diferenca: number;
  readonly usuarioResponsavel: string | null;
  readonly dataHoraConciliacao: string;
}
