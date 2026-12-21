import { PageHelpComponent } from '../../shared/page-help/page-help.component';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import {
  catchError,
  debounceTime,
  finalize,
  of,
  startWith,
  switchMap,
  tap,
} from 'rxjs';

import { FiltroClassificacaoProdutoComponent } from '../../shared/filtro-classificacao-produto/filtro-classificacao-produto.component';

import { VendaProdutoResumo } from './vendas-produtos';
import { compararVendasPorLoja } from './vendas-produtos-comparacao';
import {
  alternarFiltroHierarquia,
  filtrarVendasPorHierarquia,
  resumirHierarquiaVendas,
  type FiltrosHierarquiaVendas,
  type NivelHierarquia,
  type ResumoHierarquiaVendas,
} from './vendas-produtos-resumo';
import { VendasProdutosService } from './vendas-produtos.service';
import { formatarDataInputLocal } from '../../shared/date-utils';

type DirecaoOrdenacao = 'asc' | 'desc';
type ColunaResumo = 'secao' | 'grupo' | 'subgrupo' | 'valorLiquido' | 'percentual';
type ColunaOrdenacaoVendas =
  | 'idProduto'
  | 'descricaoProduto'
  | 'quantidade'
  | 'valorTotalBruto'
  | 'valorDesconto'
  | 'valorTotalLiquido'
  | `loja:${string}`;

interface OrdenacaoVendas {
  readonly coluna: ColunaOrdenacaoVendas;
  readonly direcao: DirecaoOrdenacao;
}

interface VendaProdutoMatrizLinha {
  readonly idProduto: number;
  readonly descricaoProduto: string | null;
  readonly quantidadePorLoja: Readonly<Record<string, number>>;
  readonly quantidade: number;
  readonly valorTotalBruto: number;
  readonly valorDesconto: number;
  readonly valorTotalLiquido: number;
}

@Component({
  selector: 'app-vendas-produtos',
  imports: [PageHelpComponent, ReactiveFormsModule, FiltroClassificacaoProdutoComponent],
  templateUrl: './vendas-produtos.component.html',
  styleUrl: './vendas-produtos.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VendasProdutosComponent {
  private readonly formBuilder = inject(FormBuilder);
  private readonly vendasProdutosService = inject(VendasProdutosService);
  private readonly hoje = new Date();

  protected readonly lojas = ['101260', '101261', '101266', '107005'];
  protected readonly carregando = signal(true);
  protected readonly erroCarregamento = signal(false);
  protected readonly filtrosResumo = signal<FiltrosHierarquiaVendas>({});
  protected readonly filtrosResumoAtivos = computed(() => {
    const nomes = { secao: 'Secao', grupo: 'Grupo', subgrupo: 'Subgrupo' };
    const niveis: readonly NivelHierarquia[] = ['secao', 'grupo', 'subgrupo'];
    return niveis.flatMap((nivel) => {
      const filtro = this.filtrosResumo()[nivel];
      return filtro ? [{ nivel, rotulo: `${nomes[nivel]}: ${filtro.rotulo}` }] : [];
    });
  });
  protected readonly ordenacao = signal<OrdenacaoVendas>({
    coluna: 'valorTotalLiquido',
    direcao: 'desc',
  });
  protected readonly filtros = this.formBuilder.nonNullable.group({
    dataInicial: [this.obterDataHoje()],
    dataFinal: [this.obterDataHoje()],
    sapLoja: [''],
    termo: [''],
    classificacoes: this.formBuilder.nonNullable.control<readonly string[]>([]),
  });
  private readonly vendasConsultadas = toSignal(
    this.filtros.valueChanges.pipe(
      startWith(this.filtros.getRawValue()),
      debounceTime(300),
      tap(() => {
        this.carregando.set(true);
        this.erroCarregamento.set(false);
      }),
      switchMap((filtros) =>
        this.vendasProdutosService
          .listarVendasPorProduto({
            dataInicial: filtros.dataInicial ?? '',
            dataFinal: filtros.dataFinal ?? '',
            sapLoja: filtros.sapLoja || null,
            termo: filtros.termo || null,
            classificacoes: filtros.classificacoes ?? [],
          })
          .pipe(
            catchError(() => {
              this.erroCarregamento.set(true);
              return of([]);
            }),
            finalize(() => this.carregando.set(false)),
          ),
      ),
      takeUntilDestroyed(),
    ),
    { initialValue: [] },
  );
  protected readonly vendas = computed(() =>
    filtrarVendasPorHierarquia(this.vendasConsultadas(), this.filtrosResumo()),
  );
  protected readonly lojasMatriz = computed(() => this.listarLojasMatriz(this.vendas()));
  protected readonly produtosMatriz = computed(() => this.montarMatrizProdutos(this.vendas()));
  protected readonly produtosComDestaques = computed(() => {
    const lojas = this.lojasMatriz();
    return this.produtosMatriz().map(produto => ({
      ...produto,
      destaquesPorLoja: compararVendasPorLoja(produto.quantidadePorLoja, lojas),
    }));
  });
  protected readonly totalProdutosExibidos = computed(() => this.produtosMatriz().length);
  protected readonly totalQuantidade = computed(() =>
    this.vendas().reduce((total, venda) => total + venda.quantidade, 0),
  );
  protected readonly totalBruto = computed(() =>
    this.vendas().reduce((total, venda) => total + venda.valorTotalBruto, 0),
  );
  protected readonly totalDesconto = computed(() =>
    this.vendas().reduce((total, venda) => total + venda.valorDesconto, 0),
  );
  protected readonly totalLiquido = computed(() =>
    this.vendas().reduce((total, venda) => total + venda.valorTotalLiquido, 0),
  );
  protected readonly ordenacaoResumo = signal<{ coluna: ColunaResumo; direcao: DirecaoOrdenacao }>({
    coluna: 'valorLiquido', direcao: 'desc',
  });
  protected readonly resumoHierarquia = computed(() => {
    const { coluna, direcao } = this.ordenacaoResumo();
    return resumirHierarquiaVendas(this.vendas()).slice().sort((a, b) => {
      const comparacao = coluna === 'valorLiquido' || coluna === 'percentual'
        ? (a[coluna] ?? 0) - (b[coluna] ?? 0)
        : a[coluna].localeCompare(b[coluna], 'pt-BR', { numeric: true, sensitivity: 'base' });
      return comparacao === 0
        ? a.chave.localeCompare(b.chave)
        : comparacao * (direcao === 'asc' ? 1 : -1);
    });
  });

  protected ordenarResumo(coluna: ColunaResumo): void {
    const atual = this.ordenacaoResumo();
    this.ordenacaoResumo.set({
      coluna,
      direcao: atual.coluna === coluna
        ? (atual.direcao === 'asc' ? 'desc' : 'asc')
        : (coluna === 'valorLiquido' || coluna === 'percentual' ? 'desc' : 'asc'),
    });
  }

  protected alternarFiltroResumo(nivel: NivelHierarquia, resumo: ResumoHierarquiaVendas): void {
    this.filtrosResumo.update((filtros) => alternarFiltroHierarquia(filtros, nivel, resumo));
  }

  protected filtroResumoAtivo(nivel: NivelHierarquia, resumo: ResumoHierarquiaVendas): boolean {
    return this.filtrosResumo()[nivel]?.chave === resumo.chaves[nivel];
  }

  protected tituloFiltroResumo(nivel: NivelHierarquia, resumo: ResumoHierarquiaVendas): string {
    return `${this.filtroResumoAtivo(nivel, resumo) ? 'Remover filtro' : 'Filtrar'}: ${resumo[nivel]}`;
  }

  protected removerFiltroResumo(nivel: NivelHierarquia): void {
    this.filtrosResumo.update((filtros) => {
      const novos = { ...filtros };
      delete novos[nivel];
      return novos;
    });
  }

  protected ariaSortResumo(coluna: ColunaResumo): 'ascending' | 'descending' | 'none' {
    const atual = this.ordenacaoResumo();
    return atual.coluna !== coluna ? 'none' : atual.direcao === 'asc' ? 'ascending' : 'descending';
  }

  protected indicadorResumo(coluna: ColunaResumo): string {
    const ordem = this.ariaSortResumo(coluna);
    return ordem === 'none' ? '-' : ordem === 'ascending' ? '^' : 'v';
  }

  protected formatarPercentual(valor: number | null): string {
    return valor === null ? '-' : `${valor.toLocaleString('pt-BR', {
      minimumFractionDigits: 2, maximumFractionDigits: 2,
    })}%`;
  }

  protected aplicarClassificacao(valores: readonly string[]): void {
    this.filtrosResumo.set({});
    this.filtros.controls.classificacoes.setValue(valores);
  }

  protected limparFiltros(): void {
    this.filtrosResumo.set({});
    this.filtros.patchValue({
      sapLoja: '',
      termo: '',
      classificacoes: [],
    });
  }

  protected formatarMoeda(valor: number | null | undefined): string {
    return this.vendasProdutosService.formatarMoeda(valor);
  }

  protected formatarQuantidade(valor: number | null | undefined): string {
    return this.vendasProdutosService.formatarQuantidade(valor);
  }

  protected formatarData(data: string | null | undefined): string {
    return this.vendasProdutosService.formatarData(data);
  }

  protected totalQuantidadeLoja(sapLoja: string): number {
    return this.produtosMatriz().reduce(
      (total, produto) => total + (produto.quantidadePorLoja[sapLoja] ?? 0),
      0,
    );
  }

  protected trackProdutoMatriz(_: number, venda: VendaProdutoMatrizLinha): string {
    return `${venda.idProduto}-${venda.descricaoProduto ?? ''}`;
  }

  protected colunaLoja(sapLoja: string): ColunaOrdenacaoVendas {
    return `loja:${sapLoja}`;
  }

  protected ordenarPorLoja(sapLoja: string): void {
    this.ordenarPor(`loja:${sapLoja}`);
  }

  protected ordenarPor(coluna: ColunaOrdenacaoVendas): void {
    const atual = this.ordenacao();
    const direcaoInicial: DirecaoOrdenacao = [
      'quantidade',
      'valorTotalBruto',
      'valorDesconto',
      'valorTotalLiquido',
    ].includes(coluna)
      ? 'desc'
      : 'asc';

    this.ordenacao.set({
      coluna,
      direcao: atual.coluna === coluna ? (atual.direcao === 'asc' ? 'desc' : 'asc') : direcaoInicial,
    });
  }

  protected indicadorOrdenacao(coluna: ColunaOrdenacaoVendas): string {
    const ordenacao = this.ordenacao();

    if (ordenacao.coluna !== coluna) {
      return '-';
    }

    return ordenacao.direcao === 'asc' ? '^' : 'v';
  }

  protected ariaSort(coluna: ColunaOrdenacaoVendas): 'ascending' | 'descending' | 'none' {
    const ordenacao = this.ordenacao();

    if (ordenacao.coluna !== coluna) {
      return 'none';
    }

    return ordenacao.direcao === 'asc' ? 'ascending' : 'descending';
  }

  private listarLojasMatriz(vendas: readonly VendaProdutoResumo[]): readonly string[] {
    const lojas = Array.from(new Set(vendas.map((venda) => venda.sapLoja))).sort((lojaA, lojaB) =>
      lojaA.localeCompare(lojaB, 'pt-BR', { numeric: true }),
    );

    if (lojas.length > 0) {
      return lojas;
    }

    const lojaFiltrada = this.filtros.controls.sapLoja.value;

    return lojaFiltrada ? [lojaFiltrada] : this.lojas;
  }

  private montarMatrizProdutos(vendas: readonly VendaProdutoResumo[]): readonly VendaProdutoMatrizLinha[] {
    const produtos = new Map<string, VendaProdutoMatrizLinha>();
    const ordenacao = this.ordenacao();

    for (const venda of vendas) {
      const chave = `${venda.idProduto}|${venda.descricaoProduto ?? ''}`;
      const itemAtual = produtos.get(chave);

      if (!itemAtual) {
        produtos.set(chave, {
          idProduto: venda.idProduto,
          descricaoProduto: venda.descricaoProduto,
          quantidadePorLoja: {
            [venda.sapLoja]: venda.quantidade,
          },
          quantidade: venda.quantidade,
          valorTotalBruto: venda.valorTotalBruto,
          valorDesconto: venda.valorDesconto,
          valorTotalLiquido: venda.valorTotalLiquido,
        });
        continue;
      }

      produtos.set(chave, {
        ...itemAtual,
        quantidadePorLoja: {
          ...itemAtual.quantidadePorLoja,
          [venda.sapLoja]: (itemAtual.quantidadePorLoja[venda.sapLoja] ?? 0) + venda.quantidade,
        },
        quantidade: itemAtual.quantidade + venda.quantidade,
        valorTotalBruto: itemAtual.valorTotalBruto + venda.valorTotalBruto,
        valorDesconto: itemAtual.valorDesconto + venda.valorDesconto,
        valorTotalLiquido: itemAtual.valorTotalLiquido + venda.valorTotalLiquido,
      });
    }

    return Array.from(produtos.values()).sort((a, b) => {
      const comparacao = this.compararVendas(a, b, ordenacao.coluna);
      return ordenacao.direcao === 'asc' ? comparacao : comparacao * -1;
    });
  }

  private compararVendas(
    vendaA: VendaProdutoMatrizLinha,
    vendaB: VendaProdutoMatrizLinha,
    coluna: ColunaOrdenacaoVendas,
  ): number {
    if (coluna === 'idProduto') {
      return vendaA.idProduto - vendaB.idProduto;
    }

    if (coluna === 'descricaoProduto') {
      return (vendaA.descricaoProduto ?? '').localeCompare(vendaB.descricaoProduto ?? '', 'pt-BR', {
        numeric: true,
        sensitivity: 'base',
      });
    }

    if (coluna === 'quantidade' || coluna === 'valorTotalBruto' || coluna === 'valorDesconto' || coluna === 'valorTotalLiquido') {
      return vendaA[coluna] - vendaB[coluna];
    }

    const sapLoja = coluna.replace('loja:', '');

    return (vendaA.quantidadePorLoja[sapLoja] ?? 0) - (vendaB.quantidadePorLoja[sapLoja] ?? 0);
  }

  private obterDataHoje(): string {
    return formatarDataInputLocal(this.hoje);
  }
}
