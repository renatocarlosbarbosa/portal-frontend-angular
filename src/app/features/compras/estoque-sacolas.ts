export interface EstoqueSacolaResumo {
  readonly sapLoja: number;
  readonly lojaNome: string | null;
  readonly itemCompraId: number;
  readonly itemDescricao: string;
  readonly grupoNome: string;
  readonly unidadeSigla: string;
  readonly fornecedorId: number | null;
  readonly fornecedorNome: string | null;
  readonly quantidadeAtual: number;
  readonly quantidadeMinima: number;
  readonly statusEstoque: EstoqueSacolaStatus;
  readonly dataContagem: string | null;
  readonly usuarioResponsavel: string | null;
  readonly observacao: string | null;
  readonly atualizadoEm: string | null;
}

export interface ItemSacola {
  readonly id: number;
  readonly descricao: string;
  readonly unidadeSigla: string;
  readonly fornecedorNome: string | null;
  readonly quantidadeMinimaSugerida: number;
  readonly quantidadePadraoCompra: number;
}

export interface MovimentoEstoqueSacola {
  readonly id: number;
  readonly sapLoja: number;
  readonly lojaNome: string | null;
  readonly itemCompraId: number;
  readonly itemDescricao: string;
  readonly unidadeSigla: string;
  readonly tipoMovimento: string;
  readonly quantidadeAnterior: number;
  readonly quantidadeMovimento: number;
  readonly quantidadeAtual: number;
  readonly dataMovimento: string;
  readonly usuarioResponsavel: string | null;
  readonly observacao: string | null;
}

export interface SalvarEstoqueSacolaRequest {
  readonly sapLoja: number;
  readonly itemCompraId: number;
  readonly quantidadeAtual: number;
  readonly quantidadeMinima: number;
  readonly dataContagem: string;
  readonly usuarioResponsavel?: string | null;
  readonly observacao?: string | null;
}

export type EstoqueSacolaStatus = 'OK' | 'BAIXO' | 'ZERADO';
export type EstoqueSacolaStatusFiltro = 'todos' | EstoqueSacolaStatus;
