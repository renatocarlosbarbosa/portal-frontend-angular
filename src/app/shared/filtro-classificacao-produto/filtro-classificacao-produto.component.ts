import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect,
  inject, input, output, signal, viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { PrimeTemplate, TreeNode } from 'primeng/api';
import { Popover } from 'primeng/popover';
import { Tree } from 'primeng/tree';
import {
  ClassificacaoProduto, DadosNoClassificacao, montarArvoreClassificacao,
  percorrerArvore, prepararArvoreClassificacao,
} from './classificacao-produto';
import { ACESSIBILIDADE_ARVORE_CLASSIFICACAO } from './acessibilidade-arvore-classificacao';
import { ClassificacaoProdutoService } from './classificacao-produto.service';

@Component({
  selector: 'app-filtro-classificacao-produto',
  imports: [ReactiveFormsModule, Popover, Tree, PrimeTemplate],
  templateUrl: './filtro-classificacao-produto.component.html',
  styleUrl: './filtro-classificacao-produto.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FiltroClassificacaoProdutoComponent {
  readonly inputId = input('classificacao-produto');
  readonly selecionados = input<readonly string[]>([]);
  readonly exibirChips = input(false);
  readonly aplicarSelecao = output<readonly string[]>();

  private readonly service = inject(ClassificacaoProdutoService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly painel = viewChild.required(Popover);
  private readonly botao = viewChild.required<ElementRef<HTMLButtonElement>>('botao');
  private readonly campoPesquisa = viewChild<ElementRef<HTMLInputElement>>('campoPesquisa');
  protected readonly aberto = signal(false);
  protected readonly carregando = signal(true);
  protected readonly erro = signal(false);
  protected readonly classificacoes = signal<readonly ClassificacaoProduto[]>([]);
  protected readonly rascunho = signal<ReadonlySet<string>>(new Set());
  protected readonly expandidos = signal<ReadonlySet<string>>(new Set());
  private readonly recolhidosPesquisa = signal<ReadonlySet<string>>(new Set());
  protected readonly pesquisa = new FormControl('', { nonNullable: true });
  private readonly termo = toSignal(this.pesquisa.valueChanges, { initialValue: '' });
  private readonly arvoreCompleta = computed(() => montarArvoreClassificacao(this.classificacoes()));
  private readonly todosNos = computed(() => percorrerArvore(this.arvoreCompleta()));
  protected readonly valores = computed(() => this.todosNos().filter(no => no.leaf).flatMap(no => no.data!.valores));
  protected readonly ptPainel = computed(() => ({ root: { id: this.inputId() + '-painel' } }));
  protected readonly ptArvore = ACESSIBILIDADE_ARVORE_CLASSIFICACAO;
  protected readonly opcoes = computed(() => prepararArvoreClassificacao(
    this.arvoreCompleta(), this.rascunho(), this.termo(), this.expandidos(), false, this.recolhidosPesquisa(),
  ));
  protected readonly nosSelecionados = computed(() => percorrerArvore(this.opcoes()).filter(no =>
    no.data!.quantidadeSelecionada === no.data!.valores.length));
  protected readonly quantidade = computed(() => this.valores().filter(valor => this.rascunho().has(valor)).length);
  protected readonly todosSelecionados = computed(() => this.valores().length > 0 && this.quantidade() === this.valores().length);
  protected readonly parcialmenteSelecionados = computed(() => this.quantidade() > 0 && !this.todosSelecionados());
  protected readonly resumo = computed(() => this.selecionados().length
    ? this.textoQuantidade(this.selecionados().length) : 'Seção / Grupo / Subgrupo');
  protected readonly chips = computed(() => this.todosNos().filter(no => no.leaf
    && this.selecionados().includes(no.data!.valores[0])));

  constructor() {
    effect(() => {
      if (!this.aberto()) this.rascunho.set(new Set(this.selecionados()));
    });
    effect(() => {
      this.termo();
      this.recolhidosPesquisa.set(new Set());
    });
    this.carregar();
  }

  protected carregar(): void {
    this.carregando.set(true);
    this.erro.set(false);
    this.service.listar().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: dados => { this.classificacoes.set(dados); this.carregando.set(false); },
      error: () => { this.erro.set(true); this.carregando.set(false); },
    });
  }

  protected abrir(): void {
    this.rascunho.set(new Set(this.selecionados()));
    this.pesquisa.setValue('');
    this.aberto.set(true);
    this.campoPesquisa()?.nativeElement.focus();
  }

  protected fechar(): void { this.aberto.set(false); }

  protected selecionarNo(no: TreeNode<DadosNoClassificacao>, selecionar: boolean): void {
    // Selecionar um pai durante a pesquisa inclui tambem seus descendentes ocultos.
    const original = this.todosNos().find(item => item.key === no.key);
    if (!original) return;
    this.rascunho.update(atual => {
      const novos = new Set(atual);
      for (const valor of original.data!.valores) {
        if (selecionar) novos.add(valor); else novos.delete(valor);
      }
      return novos;
    });
  }

  protected expandir(no: TreeNode<DadosNoClassificacao>, expandir: boolean): void {
    if (this.termo().trim()) this.recolhidosPesquisa.update(atual => {
      const novos = new Set(atual);
      if (expandir) novos.delete(no.key!); else novos.add(no.key!);
      return novos;
    });
    this.expandidos.update(atual => {
      const novos = new Set(atual);
      if (expandir) novos.add(no.key!); else novos.delete(no.key!);
      return novos;
    });
  }

  protected alternarTodos(evento: Event): void {
    this.rascunho.set(new Set((evento.target as HTMLInputElement).checked ? this.valores() : []));
  }

  protected limpar(): void { this.rascunho.set(new Set()); }

  protected aplicar(): void {
    this.aplicarSelecao.emit(this.valores().filter(valor => this.rascunho().has(valor)));
    this.painel().hide();
    this.voltarFoco();
  }

  protected voltarFoco(): void { this.botao().nativeElement.focus(); }

  protected removerChip(valor: string): void {
    this.aplicarSelecao.emit(this.selecionados().filter(item => item !== valor));
  }

  protected textoQuantidade(quantidade: number): string {
    return `${quantidade} ${quantidade === 1 ? 'subgrupo selecionado' : 'subgrupos selecionados'}`;
  }
}
