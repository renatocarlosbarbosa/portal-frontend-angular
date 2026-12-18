import { DOCUMENT } from '@angular/common';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { ExtratoResumo, ExtratoResumoFiltros } from './financeiro-consultas';
import { FinanceiroConsultasService } from './financeiro-consultas.service';

type MovimentoResumo = 'AMBOS' | 'ENTRADA' | 'SAIDA';
type LinhaResumo = ExtratoResumo & { readonly valor: number };

@Component({
  selector: 'app-extrato-resumo',
  templateUrl: './extrato-resumo.component.html',
  styleUrl: './extrato-resumo.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExtratoResumoComponent {
  readonly filtros = input.required<ExtratoResumoFiltros>();
  readonly lojas = input.required<readonly string[]>();
  readonly fechar = output<void>();
  protected readonly lojaSelecionada = linkedSignal(() => this.filtros().sapLoja ?? '');
  protected readonly movimento = linkedSignal<MovimentoResumo>(() => {
    const natureza = this.filtros().natureza;
    return natureza === 'ENTRADA' || natureza === 'SAIDA' ? natureza : 'AMBOS';
  });
  private readonly service = inject(FinanceiroConsultasService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly tentativa = signal(0);
  protected readonly carregando = signal(true);
  protected readonly erro = signal(false);
  protected readonly linhas = signal<readonly ExtratoResumo[]>([]);
  protected readonly grupos = computed(() => {
    const movimento = this.movimento();
    const lojas = new Map<string, ExtratoResumo[]>();
    for (const linha of this.linhas()) {
      const itens = lojas.get(linha.sapLoja) ?? [];
      itens.push(linha);
      lojas.set(linha.sapLoja, itens);
    }
    return [...lojas].map(([loja, itens]) => {
      const entradas = movimento === 'SAIDA' ? [] : this.separar(itens, 'entradas');
      const saidas = movimento === 'ENTRADA' ? [] : this.separar(itens, 'saidas');
      const totalEntradas = this.somar(entradas);
      const totalSaidas = this.somar(saidas);
      return { loja, entradas, saidas, totalEntradas, totalSaidas,
        saldo: (Math.round(totalEntradas * 100) + Math.round(totalSaidas * 100)) / 100 };
    }).filter((grupo) => grupo.entradas.length > 0 || grupo.saidas.length > 0);
  });
  protected readonly totais = computed(() => {
    const entradas = this.grupos().reduce((soma, grupo) => soma + Math.round(grupo.totalEntradas * 100), 0);
    const saidas = this.grupos().reduce((soma, grupo) => soma + Math.round(grupo.totalSaidas * 100), 0);
    return { entradas: entradas / 100, saidas: saidas / 100, saldo: (entradas + saidas) / 100 };
  });

  constructor() {
    afterNextRender(() => {
      const anterior = this.document.activeElement;
      const dialog = this.dialog().nativeElement;
      dialog.showModal();
      this.destroyRef.onDestroy(() => {
        dialog.close();
        if (anterior instanceof HTMLElement) {
          anterior.focus();
        }
      });
    });
    effect((onCleanup) => {
      const filtros = { ...this.filtros(), sapLoja: this.lojaSelecionada() || null };
      this.tentativa();
      this.carregando.set(true);
      this.erro.set(false);
      this.linhas.set([]);
      const consulta = this.service.listarResumoExtrato(filtros).subscribe({
        next: (linhas) => {
          this.linhas.set(linhas);
          this.carregando.set(false);
        },
        error: () => {
          this.erro.set(true);
          this.carregando.set(false);
        },
      });
      onCleanup(() => consulta.unsubscribe());
    });
  }

  protected moeda(valor: number): string {
    return this.service.formatarMoeda(valor);
  }

  protected recarregar(): void {
    this.tentativa.update((tentativa) => tentativa + 1);
  }

  protected selecionarLoja(event: Event): void {
    this.lojaSelecionada.set((event.target as HTMLSelectElement).value);
  }

  protected selecionarMovimento(event: Event): void {
    const movimento = (event.target as HTMLSelectElement).value;
    this.movimento.set(movimento === 'ENTRADA' || movimento === 'SAIDA' ? movimento : 'AMBOS');
  }

  protected data(valor: string): string {
    return this.service.formatarData(valor);
  }

  private separar(linhas: readonly ExtratoResumo[], campo: 'entradas' | 'saidas'): readonly LinhaResumo[] {
    const sinal = campo === 'entradas' ? 1 : -1;
    return linhas.filter((linha) => linha[campo] > 0)
      .map((linha) => ({ ...linha, valor: sinal * Math.round(linha[campo] * 100) / 100 }));
  }

  private somar(linhas: readonly LinhaResumo[]): number {
    return linhas.reduce((soma, linha) => soma + Math.round(linha.valor * 100), 0) / 100;
  }
}
