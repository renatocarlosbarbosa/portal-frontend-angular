export interface IaEstado {
  readonly habilitada: boolean;
  readonly fornecedor: string;
  readonly modelo: string;
  readonly credencialConfigurada: boolean;
}

export interface IaTesteResultado {
  readonly tempoMs: number;
  readonly resposta: {
    readonly modelo: string;
    readonly texto: string;
    readonly idRequisicao: string | null;
    readonly consumo: {
      readonly entrada: number | null;
      readonly saida: number | null;
      readonly cache: number | null;
    };
  };
}
