import { Injectable, computed, signal } from '@angular/core';

import {
  CaixaConfiguracao,
  CaixaContagemItem,
  CaixaDenominacao,
  CaixaFechamentoEstado,
  CaixaRecebimentosEletronicos,
  FechamentoCaixaDTO,
} from './caixa-fechamento';

const STORAGE_KEY = 'portal.caixa.fechamento.v1';

const ESTADO_INICIAL: CaixaFechamentoEstado = {
  suprimento: 0,
  quantidades: {},
  recebimentosEletronicos: {
    totalMaquininha: 0,
    pix: 0,
    cartoes: 0,
  },
};

@Injectable({
  providedIn: 'root',
})
export class CaixaFechamentoService {
  private readonly estado = signal<CaixaFechamentoEstado>(this.carregarEstado());
  private readonly configuracao = computed<CaixaConfiguracao>(() => this.estado().configuracao ?? {
    denominacoes: [],
    formasRecebimento: [],
  });

  readonly denominacoes = computed(() =>
    [...this.configuracao().denominacoes]
      .filter((denominacao) => denominacao.ativo)
      .sort((a, b) => a.ordem - b.ordem),
  );
  readonly recebimentosEletronicos = computed(() => this.estado().recebimentosEletronicos);
  readonly itensContagem = computed(() =>
    this.denominacoes().map((denominacao) => this.criarItemContagem(denominacao)),
  );
  readonly suprimento = computed(() => this.estado().suprimento ?? 0);
  readonly totalDinheiroContado = computed(() =>
    this.arredondar(this.itensContagem().reduce((total, item) => total + item.valorTotal, 0)),
  );
  readonly totalDinheiro = computed(() =>
    this.arredondar(this.totalDinheiroContado() - this.suprimento()),
  );
  readonly totalPix = computed(() => this.recebimentosEletronicos().pix);
  readonly totalCartoes = computed(() => this.recebimentosEletronicos().cartoes);
  readonly totalGeral = computed(() =>
    this.arredondar(this.totalDinheiro() + this.totalPix() + this.totalCartoes()),
  );

  aplicarConfiguracao(configuracao: CaixaConfiguracao): void {
    this.atualizarEstado((estadoAtual) => ({ ...estadoAtual, configuracao }));
  }

  atualizarSuprimento(valor: number): void {
    this.atualizarEstado((estadoAtual) => ({
      ...estadoAtual,
      suprimento: this.normalizarValor(valor),
    }));
  }

  atualizarQuantidade(denominacaoCodigo: string, quantidade: number): void {
    const quantidadeNormalizada = this.normalizarQuantidade(quantidade);
    this.atualizarEstado((estadoAtual) => ({
      ...estadoAtual,
      quantidades: {
        ...estadoAtual.quantidades,
        [denominacaoCodigo]: quantidadeNormalizada,
      },
    }));
  }

  atualizarRecebimentosEletronicos(totalMaquininha: number, pix: number): void {
    const totalMaquininhaNormalizado = this.normalizarValor(totalMaquininha);
    const pixNormalizado = this.normalizarValor(pix);
    const cartoes = Math.max(totalMaquininhaNormalizado - pixNormalizado, 0);

    this.atualizarEstado((estadoAtual) => ({
      ...estadoAtual,
      recebimentosEletronicos: {
        totalMaquininha: totalMaquininhaNormalizado,
        pix: pixNormalizado,
        cartoes: this.arredondar(cartoes),
      },
    }));
  }

  limpar(): void {
    this.estado.set({ ...ESTADO_INICIAL, configuracao: this.configuracao() });
    this.removerEstadoSalvo();
  }

  gerarDTOBase(): FechamentoCaixaDTO {
    return {
      suprimento: this.suprimento(),
      totalDinheiroContado: this.totalDinheiroContado(),
      sapLoja: null,
      dataMovimento: null,
      usuarioResponsavel: null,
      itensContagem: this.itensContagem(),
      formasRecebimento: [
        {
          formaCodigo: 'DINHEIRO',
          valorInformado: this.totalDinheiro(),
          valorCalculado: this.totalDinheiro(),
        },
        {
          formaCodigo: 'PIX',
          valorInformado: this.totalPix(),
          valorCalculado: this.totalPix(),
        },
        {
          formaCodigo: 'CARTAO',
          valorInformado: this.recebimentosEletronicos().totalMaquininha,
          valorCalculado: this.totalCartoes(),
        },
      ],
      totalDinheiro: this.totalDinheiro(),
      totalPix: this.totalPix(),
      totalCartoes: this.totalCartoes(),
      totalGeral: this.totalGeral(),
      observacao: null,
    };
  }

  formatarMoeda(valor: number): string {
    return valor.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });
  }

  private criarItemContagem(denominacao: CaixaDenominacao): CaixaContagemItem {
    const quantidade = this.estado().quantidades[denominacao.codigo] ?? 0;

    return {
      denominacaoCodigo: denominacao.codigo,
      valorUnitario: denominacao.valor,
      quantidade,
      valorTotal: this.arredondar(quantidade * denominacao.valor),
    };
  }

  private carregarEstado(): CaixaFechamentoEstado {
    if (typeof localStorage === 'undefined') {
      return ESTADO_INICIAL;
    }

    const conteudo = localStorage.getItem(STORAGE_KEY);
    if (!conteudo) {
      return ESTADO_INICIAL;
    }

    try {
      const estado = JSON.parse(conteudo) as CaixaFechamentoEstado;
      return {
        suprimento: this.normalizarValor(estado.suprimento),
        configuracao: estado.configuracao,
        quantidades: estado.quantidades ?? {},
        recebimentosEletronicos: this.normalizarRecebimentos(estado.recebimentosEletronicos),
      };
    } catch {
      return ESTADO_INICIAL;
    }
  }

  private atualizarEstado(atualizar: (estado: CaixaFechamentoEstado) => CaixaFechamentoEstado): void {
    this.estado.update(atualizar);
    this.salvarEstado(this.estado());
  }

  private salvarEstado(estado: CaixaFechamentoEstado): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(estado));
    }
  }

  private removerEstadoSalvo(): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  private normalizarRecebimentos(
    recebimentos: CaixaRecebimentosEletronicos | null | undefined,
  ): CaixaRecebimentosEletronicos {
    return {
      totalMaquininha: this.normalizarValor(recebimentos?.totalMaquininha),
      pix: this.normalizarValor(recebimentos?.pix),
      cartoes: this.normalizarValor(recebimentos?.cartoes),
    };
  }

  private normalizarQuantidade(valor: number | null | undefined): number {
    if (!Number.isFinite(valor) || !valor || valor < 0) {
      return 0;
    }

    return Math.trunc(valor);
  }

  private normalizarValor(valor: number | null | undefined): number {
    if (!Number.isFinite(valor) || !valor || valor < 0) {
      return 0;
    }

    return this.arredondar(valor);
  }

  private arredondar(valor: number): number {
    return Math.round((valor + Number.EPSILON) * 100) / 100;
  }
}
