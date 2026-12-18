import { PageHelpComponent } from '../../shared/page-help/page-help.component';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, debounceTime, finalize, forkJoin, of, startWith } from 'rxjs';

import {
  EstoqueSacolaResumo,
  EstoqueSacolaStatus,
  EstoqueSacolaStatusFiltro,
  ItemSacola,
  MovimentoEstoqueSacola,
} from './estoque-sacolas';
import { EstoqueSacolasService } from './estoque-sacolas.service';
import { formatarDataInputLocal } from '../../shared/date-utils';

type SortDirection = 'asc' | 'desc';
type EstoqueSacolaSortColumn =
  | 'sapLoja'
  | 'itemDescricao'
  | 'quantidadeAtual'
  | 'quantidadeMinima'
  | 'statusEstoque'
  | 'dataContagem'
  | 'atualizadoEm';

interface EstoqueSacolaSortState {
  readonly column: EstoqueSacolaSortColumn;
  readonly direction: SortDirection;
}

@Component({
  selector: 'app-estoque-sacolas',
  imports: [PageHelpComponent, ReactiveFormsModule],
  templateUrl: './estoque-sacolas.component.html',
  styleUrl: './estoque-sacolas.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstoqueSacolasComponent {
  private readonly estoqueSacolasService = inject(EstoqueSacolasService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly lojas = [101260, 101261, 101266, 107005];
  protected readonly statusOpcoes: readonly { valor: EstoqueSacolaStatusFiltro; rotulo: string }[] = [
    { valor: 'todos', rotulo: 'Todos' },
    { valor: 'OK', rotulo: 'OK' },
    { valor: 'BAIXO', rotulo: 'Baixo' },
    { valor: 'ZERADO', rotulo: 'Zerado' },
  ];
  protected readonly filtrosForm = this.formBuilder.nonNullable.group({
    sapLoja: ['todos'],
    termo: [''],
    statusEstoque: ['todos' as EstoqueSacolaStatusFiltro],
  });
  protected readonly registroForm = this.formBuilder.nonNullable.group({
    sapLoja: [101260, [Validators.required]],
    itemCompraId: [0, [Validators.required, Validators.min(1)]],
    quantidadeAtual: [0, [Validators.required, Validators.min(0)]],
    quantidadeMinima: [0, [Validators.required, Validators.min(0)]],
    dataContagem: [this.dataAtual(), [Validators.required]],
    usuarioResponsavel: [''],
    observacao: [''],
  });
  protected readonly carregando = signal(false);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly sucesso = signal<string | null>(null);
  protected readonly resumo = signal<readonly EstoqueSacolaResumo[]>([]);
  protected readonly itens = signal<readonly ItemSacola[]>([]);
  protected readonly movimentos = signal<readonly MovimentoEstoqueSacola[]>([]);
  protected readonly ordenacao = signal<EstoqueSacolaSortState>({
    column: 'sapLoja',
    direction: 'asc',
  });
  protected readonly linhasOrdenadas = computed(() => {
    const estado = this.ordenacao();

    return [...this.resumo()].sort((linhaA, linhaB) => {
      const resultado = this.comparar(linhaA, linhaB, estado.column);

      return estado.direction === 'asc' ? resultado : resultado * -1;
    });
  });
  protected readonly totalSacolas = computed(() =>
    this.resumo().reduce((total, linha) => total + (linha.quantidadeAtual ?? 0), 0),
  );
  protected readonly totalBaixos = computed(() =>
    this.resumo().filter((linha) => linha.statusEstoque === 'BAIXO' || linha.statusEstoque === 'ZERADO').length,
  );
  protected readonly totalItens = computed(() => new Set(this.resumo().map((linha) => linha.itemCompraId)).size);
  protected readonly ultimaAtualizacao = computed(() =>
    this.resumo()
      .map((linha) => linha.atualizadoEm)
      .filter((dataHora): dataHora is string => Boolean(dataHora))
      .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())
      .at(0) ?? null,
  );

  constructor() {
    this.carregarDados();

    this.filtrosForm.valueChanges
      .pipe(startWith(this.filtrosForm.getRawValue()), debounceTime(300), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.carregarResumo());
  }

  protected carregarDados(): void {
    this.carregando.set(true);
    this.erro.set(null);

    forkJoin({
      itens: this.estoqueSacolasService.listarItens(),
      resumo: this.estoqueSacolasService.listarResumo(this.filtrosNormalizados()),
      movimentos: this.estoqueSacolasService.listarMovimentos({ limite: 80 }),
    })
      .pipe(
        catchError(() => {
          this.erro.set('Nao foi possivel carregar o estoque de sacolas.');
          return of({ itens: [], resumo: [], movimentos: [] });
        }),
        finalize(() => this.carregando.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ itens, resumo, movimentos }) => {
        this.itens.set(itens);
        this.resumo.set(resumo);
        this.movimentos.set(movimentos);
        this.preencherPrimeiroItem();
      });
  }

  protected carregarResumo(): void {
    this.carregando.set(true);
    this.erro.set(null);

    this.estoqueSacolasService
      .listarResumo(this.filtrosNormalizados())
      .pipe(
        catchError(() => {
          this.erro.set('Nao foi possivel atualizar a lista de estoque.');
          return of([]);
        }),
        finalize(() => this.carregando.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((resumo) => this.resumo.set(resumo));
  }

  protected salvar(): void {
    if (this.registroForm.invalid) {
      this.registroForm.markAllAsTouched();
      this.erro.set('Revise os campos obrigatorios antes de salvar.');
      return;
    }

    const valores = this.registroForm.getRawValue();
    this.salvando.set(true);
    this.erro.set(null);
    this.sucesso.set(null);

    this.estoqueSacolasService
      .salvar({
        sapLoja: Number(valores.sapLoja),
        itemCompraId: Number(valores.itemCompraId),
        quantidadeAtual: Number(valores.quantidadeAtual),
        quantidadeMinima: Number(valores.quantidadeMinima),
        dataContagem: valores.dataContagem,
        usuarioResponsavel: valores.usuarioResponsavel || null,
        observacao: valores.observacao || null,
      })
      .pipe(
        catchError(() => {
          this.erro.set('Nao foi possivel salvar o estoque de sacolas.');
          return of(null);
        }),
        finalize(() => this.salvando.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((linhaSalva) => {
        if (!linhaSalva) {
          return;
        }

        this.sucesso.set('Estoque de sacolas registrado.');
        this.carregarResumo();
        this.carregarMovimentos();
      });
  }

  protected registrarLinha(linha: EstoqueSacolaResumo): void {
    this.registroForm.patchValue({
      sapLoja: linha.sapLoja,
      itemCompraId: linha.itemCompraId,
      quantidadeAtual: linha.quantidadeAtual ?? 0,
      quantidadeMinima: linha.quantidadeMinima ?? 0,
      dataContagem: linha.dataContagem ?? this.dataAtual(),
      usuarioResponsavel: linha.usuarioResponsavel ?? '',
      observacao: linha.observacao ?? '',
    });
    this.sucesso.set(null);
    this.erro.set(null);
  }

  protected limparFiltros(): void {
    this.filtrosForm.setValue({
      sapLoja: 'todos',
      termo: '',
      statusEstoque: 'todos',
    });
  }

  protected ordenarPor(coluna: EstoqueSacolaSortColumn): void {
    this.ordenacao.update((estadoAtual) => {
      if (estadoAtual.column !== coluna) {
        return {
          column: coluna,
          direction: coluna === 'itemDescricao' || coluna === 'sapLoja' ? 'asc' : 'desc',
        };
      }

      return {
        column: coluna,
        direction: estadoAtual.direction === 'asc' ? 'desc' : 'asc',
      };
    });
  }

  protected indicadorOrdenacao(coluna: EstoqueSacolaSortColumn): string {
    const estado = this.ordenacao();

    if (estado.column !== coluna) {
      return '-';
    }

    return estado.direction === 'asc' ? '^' : 'v';
  }

  protected ariaSort(coluna: EstoqueSacolaSortColumn): 'ascending' | 'descending' | 'none' {
    const estado = this.ordenacao();

    if (estado.column !== coluna) {
      return 'none';
    }

    return estado.direction === 'asc' ? 'ascending' : 'descending';
  }

  protected statusClasse(status: EstoqueSacolaStatus): string {
    return `status status--${status.toLowerCase()}`;
  }

  protected statusRotulo(status: EstoqueSacolaStatus): string {
    const rotulos: Record<EstoqueSacolaStatus, string> = {
      OK: 'OK',
      BAIXO: 'Baixo',
      ZERADO: 'Zerado',
    };

    return rotulos[status] ?? status;
  }

  protected formatarQuantidade(valor: number | null | undefined, unidade?: string | null): string {
    return this.estoqueSacolasService.formatarQuantidade(valor, unidade);
  }

  protected formatarData(data: string | null | undefined): string {
    return this.estoqueSacolasService.formatarData(data);
  }

  protected formatarDataHora(dataHora: string | null | undefined): string {
    return this.estoqueSacolasService.formatarDataHora(dataHora);
  }

  protected trackLinha(_indice: number, linha: EstoqueSacolaResumo): string {
    return `${linha.sapLoja}:${linha.itemCompraId}`;
  }

  protected trackItem(_indice: number, item: ItemSacola): number {
    return item.id;
  }

  protected trackMovimento(_indice: number, movimento: MovimentoEstoqueSacola): number {
    return movimento.id;
  }

  private carregarMovimentos(): void {
    this.estoqueSacolasService
      .listarMovimentos({ limite: 80 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((movimentos) => this.movimentos.set(movimentos));
  }

  private filtrosNormalizados(): {
    sapLoja?: number | null;
    termo?: string | null;
    statusEstoque?: EstoqueSacolaStatusFiltro | null;
    limite: number;
  } {
    const filtros = this.filtrosForm.getRawValue();

    return {
      sapLoja: filtros.sapLoja === 'todos' ? null : Number(filtros.sapLoja),
      termo: filtros.termo,
      statusEstoque: filtros.statusEstoque,
      limite: 700,
    };
  }

  private preencherPrimeiroItem(): void {
    const itemAtual = Number(this.registroForm.controls.itemCompraId.value);
    const primeiroItem = this.itens().at(0);

    if (!itemAtual && primeiroItem) {
      this.registroForm.patchValue({
        itemCompraId: primeiroItem.id,
        quantidadeMinima: primeiroItem.quantidadeMinimaSugerida ?? 0,
      });
    }
  }

  private comparar(
    linhaA: EstoqueSacolaResumo,
    linhaB: EstoqueSacolaResumo,
    coluna: EstoqueSacolaSortColumn,
  ): number {
    if (coluna === 'sapLoja') {
      return linhaA.sapLoja - linhaB.sapLoja;
    }

    if (coluna === 'itemDescricao') {
      return linhaA.itemDescricao.localeCompare(linhaB.itemDescricao, 'pt-BR', { sensitivity: 'base' });
    }

    if (coluna === 'quantidadeAtual') {
      return (linhaA.quantidadeAtual ?? 0) - (linhaB.quantidadeAtual ?? 0);
    }

    if (coluna === 'quantidadeMinima') {
      return (linhaA.quantidadeMinima ?? 0) - (linhaB.quantidadeMinima ?? 0);
    }

    if (coluna === 'statusEstoque') {
      return linhaA.statusEstoque.localeCompare(linhaB.statusEstoque, 'pt-BR');
    }

    if (coluna === 'dataContagem') {
      return this.dataTimestamp(linhaA.dataContagem) - this.dataTimestamp(linhaB.dataContagem);
    }

    return this.dataHoraTimestamp(linhaA.atualizadoEm) - this.dataHoraTimestamp(linhaB.atualizadoEm);
  }

  private dataTimestamp(data: string | null | undefined): number {
    return data ? new Date(`${data}T12:00:00`).getTime() : 0;
  }

  private dataHoraTimestamp(dataHora: string | null | undefined): number {
    return dataHora ? new Date(dataHora).getTime() : 0;
  }

  private dataAtual(): string {
    return formatarDataInputLocal();
  }
}
