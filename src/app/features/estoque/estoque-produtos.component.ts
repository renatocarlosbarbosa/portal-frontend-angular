import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
  catchError,
  combineLatest,
  debounceTime,
  distinctUntilChanged,
  finalize,
  of,
  startWith,
  switchMap,
  tap,
} from 'rxjs';

import { ProdutoEstoqueFlagFiltro, ProdutoEstoqueLinha } from './produto-estoque';
import { ProdutoEstoqueService } from './produto-estoque.service';
import { compararEstoquesPorLoja, ModoCoresEstoque } from './estoque-comparacao';
import { FiltroClassificacaoProdutoComponent } from '../../shared/filtro-classificacao-produto/filtro-classificacao-produto.component';


type EstoqueSortColumn = 'idProduto' | 'produto' | 'subgrupo' | 'total' | `loja:${string}`;
type SortDirection = 'asc' | 'desc';
type EstoqueQuantidadeFiltro = 'todos' | 'com-estoque' | 'sem-estoque';
type EstoqueLojaFiltro = 'todas' | string;

interface EstoqueSortState {
  readonly column: EstoqueSortColumn;
  readonly direction: SortDirection;
}

@Component({
  selector: 'app-estoque-produtos',
  imports: [ReactiveFormsModule, FiltroClassificacaoProdutoComponent],
  templateUrl: './estoque-produtos.component.html',
  styleUrl: './estoque-produtos.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstoqueProdutosComponent {
  private readonly produtoEstoqueService = inject(ProdutoEstoqueService);

  protected readonly filtroClassificacao = new FormControl<readonly string[]>([], { nonNullable: true });
  protected readonly filtro = new FormControl('', { nonNullable: true });
  protected readonly filtroAtivo = new FormControl<ProdutoEstoqueFlagFiltro>('true', { nonNullable: true });
  protected readonly filtroAtivoVenda = new FormControl<ProdutoEstoqueFlagFiltro>('true', { nonNullable: true });
  protected readonly filtroQuantidade = new FormControl<EstoqueQuantidadeFiltro>('todos', { nonNullable: true });
  protected readonly filtroLoja = new FormControl<EstoqueLojaFiltro>('todas', { nonNullable: true });
  protected readonly modoCores = new FormControl<ModoCoresEstoque>('menor-vermelho', { nonNullable: true });
  private readonly modoCoresValor = toSignal(
    this.modoCores.valueChanges,
    { initialValue: this.modoCores.value },
  );
  protected readonly filtroQuantidadeValor = toSignal(
    this.filtroQuantidade.valueChanges.pipe(startWith(this.filtroQuantidade.value)),
    { initialValue: this.filtroQuantidade.value },
  );
  protected readonly filtroLojaValor = toSignal(
    this.filtroLoja.valueChanges.pipe(startWith(this.filtroLoja.value)),
    { initialValue: this.filtroLoja.value },
  );
  protected readonly carregando = signal(true);
  protected readonly erroCarregamento = signal(false);
  protected readonly ordenacao = signal<EstoqueSortState>({
    column: 'produto',
    direction: 'asc',
  });
  protected readonly matriz = toSignal(
    combineLatest([
      this.filtro.valueChanges.pipe(startWith(this.filtro.value)),
      this.filtroAtivo.valueChanges.pipe(startWith(this.filtroAtivo.value)),
      this.filtroAtivoVenda.valueChanges.pipe(startWith(this.filtroAtivoVenda.value)),
      this.filtroClassificacao.valueChanges.pipe(startWith(this.filtroClassificacao.value)),
    ]).pipe(
      debounceTime(350),
      distinctUntilChanged(
        ([termoAnterior, ativoAnterior, ativoVendaAnterior, classificacaoAnterior],
         [termoAtual, ativoAtual, ativoVendaAtual, classificacaoAtual]) =>
          termoAnterior === termoAtual &&
          ativoAnterior === ativoAtual &&
          ativoVendaAnterior === ativoVendaAtual && classificacaoAnterior === classificacaoAtual,
      ),
      tap(() => {
        this.carregando.set(true);
        this.erroCarregamento.set(false);
      }),
      switchMap(([termo, ativo, ativoVenda, classificacoes]) =>
        this.produtoEstoqueService.listarMatriz({ termo, ativo, ativoVenda, classificacoes }).pipe(
          catchError(() => {
            this.erroCarregamento.set(true);
            return of({ lojas: [], linhas: [] });
          }),
          finalize(() => this.carregando.set(false)),
        ),
      ),
      takeUntilDestroyed(),
    ),
    { initialValue: { lojas: [], linhas: [] } },
  );
  protected readonly linhasFiltradas = computed(() => {
    const filtroQuantidade = this.filtroQuantidadeValor();

    if (filtroQuantidade === 'com-estoque') {
      return this.matriz().linhas.filter((linha) => this.quantidadeLinhaFiltroLoja(linha) !== 0);
    }

    if (filtroQuantidade === 'sem-estoque') {
      return this.matriz().linhas.filter((linha) => this.quantidadeLinhaFiltroLoja(linha) === 0);
    }

    return this.matriz().linhas;
  });
  protected readonly lojasExibidas = computed(() => {
    const lojaSelecionada = this.filtroLojaValor();

    if (lojaSelecionada !== 'todas') {
      return this.matriz().lojas.some((loja) => loja === lojaSelecionada) ? [lojaSelecionada] : [];
    }

    return this.matriz().lojas;
  });
  protected readonly linhasOrdenadas = computed(() => {
    const estado = this.ordenacao();

    return [...this.linhasFiltradas()].sort((linhaA, linhaB) => {
      const resultado = this.compararLinhas(linhaA, linhaB, estado.column);

      return estado.direction === 'asc' ? resultado : resultado * -1;
    });
  });

  protected readonly linhasComDestaques = computed(() => {
    const lojas = this.lojasExibidas();
    const modo = this.modoCoresValor();
    return this.linhasOrdenadas().map(linha => ({
      ...linha,
      destaquesPorLoja: compararEstoquesPorLoja(linha.quantidadePorLoja, lojas, modo),
    }));
  });

  protected formatarQuantidade(valor: number | undefined): string {
    if (!valor) {
      return '-';
    }

    return this.produtoEstoqueService.formatarQuantidade(valor);
  }

  protected limparFiltro(): void {
    this.filtroClassificacao.setValue([]);
    this.filtro.setValue('');
    this.filtroAtivo.setValue('true');
    this.filtroAtivoVenda.setValue('true');
    this.filtroQuantidade.setValue('todos');
    this.filtroLoja.setValue('todas');
  }

  protected async exportarInventarioCiss(): Promise<void> {
    const conteudo = this.gerarConteudoInventarioCiss();
    const nomeArquivo = `inventario-ciss-${new Date().toISOString().slice(0, 10)}.txt`;

    const janela = window as Window & {
      showSaveFilePicker?: (options: {
        suggestedName: string;
        types: Array<{
          description: string;
          accept: Record<string, string[]>;
        }>;
      }) => Promise<{
        createWritable: () => Promise<{
          write: (conteudo: Blob) => Promise<void>;
          close: () => Promise<void>;
        }>;
      }>;
    };

    if (janela.showSaveFilePicker) {
      try {
        const arquivo = await janela.showSaveFilePicker({
          suggestedName: nomeArquivo,
          types: [
            {
              description: 'Arquivo TXT',
              accept: {
                'text/plain': ['.txt'],
              },
            },
          ],
        });
        const escrita = await arquivo.createWritable();
        await escrita.write(this.criarBlobInventario(conteudo));
        await escrita.close();
        return;
      } catch (erro) {
        if (erro instanceof DOMException && erro.name === 'AbortError') {
          return;
        }
      }
    }

    this.baixarArquivo(nomeArquivo, conteudo);
  }

  protected ordenarPorLoja(sapLoja: string): void {
    this.alternarOrdenacao(`loja:${sapLoja}`);
  }

  protected ordenarPorTotal(): void {
    this.alternarOrdenacao('total');
  }

  protected ordenarPorProduto(): void {
    this.alternarOrdenacao('produto');
  }

  protected ordenarPorIdProduto(): void {
    this.alternarOrdenacao('idProduto');
  }

  protected ordenarPorSubgrupo(): void {
    this.alternarOrdenacao('subgrupo');
  }

  protected indicadorOrdenacao(coluna: EstoqueSortColumn): string {
    const estado = this.ordenacao();

    if (estado.column !== coluna) {
      return '-';
    }

    return estado.direction === 'asc' ? '^' : 'v';
  }

  protected ariaSort(coluna: EstoqueSortColumn): 'ascending' | 'descending' | 'none' {
    const estado = this.ordenacao();

    if (estado.column !== coluna) {
      return 'none';
    }

    return estado.direction === 'asc' ? 'ascending' : 'descending';
  }

  protected colunaLoja(sapLoja: string): EstoqueSortColumn {
    return `loja:${sapLoja}`;
  }

  private alternarOrdenacao(coluna: EstoqueSortColumn): void {
    this.ordenacao.update((estadoAtual) => {
      if (estadoAtual.column !== coluna) {
        return {
          column: coluna,
          direction: coluna === 'produto' || coluna === 'subgrupo' ? 'asc' : 'desc',
        };
      }

      return {
        column: coluna,
        direction: estadoAtual.direction === 'asc' ? 'desc' : 'asc',
      };
    });
  }

  private compararLinhas(
    linhaA: ProdutoEstoqueLinha,
    linhaB: ProdutoEstoqueLinha,
    coluna: EstoqueSortColumn,
  ): number {
    if (coluna === 'idProduto') {
      return linhaA.idProduto - linhaB.idProduto;
    }

    if (coluna === 'produto') {
      return linhaA.descricaoProduto.localeCompare(linhaB.descricaoProduto, 'pt-BR');
    }

    if (coluna === 'subgrupo') {
      return (linhaA.subgrupoNome ?? '').localeCompare(linhaB.subgrupoNome ?? '', 'pt-BR', { sensitivity: 'base' });
    }

    if (coluna === 'total') {
      return linhaA.total - linhaB.total;
    }

    const sapLoja = coluna.replace('loja:', '');

    return (linhaA.quantidadePorLoja[sapLoja] ?? 0) - (linhaB.quantidadePorLoja[sapLoja] ?? 0);
  }

  private quantidadeLinhaFiltroLoja(linha: ProdutoEstoqueLinha): number {
    const lojaSelecionada = this.filtroLojaValor();

    if (lojaSelecionada !== 'todas') {
      return linha.quantidadePorLoja[lojaSelecionada] ?? 0;
    }

    return linha.total;
  }

  private gerarConteudoInventarioCiss(): string {
    const linhas = this.linhasOrdenadas()
      .map((linha) => linha.numeroEan?.trim())
      .filter((ean): ean is string => Boolean(ean))
      .map((ean) => `${ean};0,000000;0,1;`);

    return ['Codigo de barras;Quantidade;Custo;', ...linhas].join('\r\n');
  }

  private criarBlobInventario(conteudo: string): Blob {
    return new Blob([conteudo], {
      type: 'text/plain;charset=utf-8',
    });
  }

  private baixarArquivo(nomeArquivo: string, conteudo: string): void {
    const url = URL.createObjectURL(this.criarBlobInventario(conteudo));
    const link = document.createElement('a');
    link.href = url;
    link.download = nomeArquivo;
    link.click();
    URL.revokeObjectURL(url);
  }
}
