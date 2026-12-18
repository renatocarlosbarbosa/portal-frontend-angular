import { PageHelpComponent } from '../../shared/page-help/page-help.component';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, finalize, forkJoin, of } from 'rxjs';

import {
  ConciliacaoManualRequest,
  LancamentoExtratoConciliacao,
  RecebimentoAdquirente,
  ValidacaoConciliacao,
} from './conciliacao-cartao-manual';
import { ConciliacaoCartaoManualService } from './conciliacao-cartao-manual.service';
import { formatarDataInputLocal } from '../../shared/date-utils';

type AbaMobile = 'adquirente' | 'extrato' | 'resumo';

@Component({
  selector: 'app-conciliacao-cartao-manual',
  imports: [PageHelpComponent, ReactiveFormsModule],
  templateUrl: './conciliacao-cartao-manual.component.html',
  styleUrl: './conciliacao-cartao-manual.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConciliacaoCartaoManualComponent {
  private readonly service = inject(ConciliacaoCartaoManualService);
  private readonly formBuilder = inject(FormBuilder);

  protected readonly lojas = ['101260', '101261', '101266', '107005'];
  protected readonly paginaRecebimentos = signal(0);
  protected readonly paginaExtratos = signal(0);
  protected readonly tamanhoPagina = 25;
  protected readonly carregandoRecebimentos = signal(false);
  protected readonly carregandoExtratos = signal(false);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly sucesso = signal<string | null>(null);
  protected readonly abaMobile = signal<AbaMobile>('adquirente');
  protected readonly recebimentos = signal<readonly RecebimentoAdquirente[]>([]);
  protected readonly extratos = signal<readonly LancamentoExtratoConciliacao[]>([]);
  protected readonly recebimentosSelecionados = signal<ReadonlySet<string>>(new Set());
  protected readonly extratosSelecionados = signal<ReadonlySet<number>>(new Set());
  protected readonly confirmacaoAberta = signal(false);
  protected readonly validacao = signal<ValidacaoConciliacao | null>(null);

  protected readonly filtrosAdquirente = this.formBuilder.nonNullable.group({
    dataInicial: [this.obterPrimeiroDiaMes(), Validators.required],
    dataFinal: [this.obterDataHoje(), Validators.required],
    loja: [''],
    adquirente: [''],
    bandeira: [''],
    modalidade: [''],
    nsu: [''],
    lote: [''],
    valorMinimo: [''],
    valorMaximo: [''],
    pesquisa: [''],
    somenteNaoConciliados: [true],
  });
  protected readonly filtrosExtrato = this.formBuilder.nonNullable.group({
    dataInicial: [this.obterPrimeiroDiaMes(), Validators.required],
    dataFinal: [this.obterDataHoje(), Validators.required],
    loja: [''],
    banco: [''],
    conta: [''],
    historico: [''],
    documento: [''],
    valorMinimo: [''],
    valorMaximo: [''],
    pesquisa: [''],
    somenteCreditos: [true],
    somenteNaoConciliados: [true],
  });
  protected readonly confirmacaoForm = this.formBuilder.nonNullable.group({
    observacao: [''],
    justificativaDiferenca: [''],
    usuarioResponsavel: [''],
  });

  protected readonly recebimentosSelecionadosLista = computed(() =>
    this.recebimentos().filter((item) => this.recebimentosSelecionados().has(item.origemChave)),
  );
  protected readonly extratosSelecionadosLista = computed(() =>
    this.extratos().filter((item) => this.extratosSelecionados().has(item.idExtratoBancario)),
  );
  protected readonly totalAdquirente = computed(() =>
    this.recebimentosSelecionadosLista().reduce((total, item) => total + item.valorLiquido, 0),
  );
  protected readonly totalExtrato = computed(() =>
    this.extratosSelecionadosLista().reduce((total, item) => total + Math.abs(item.valorCredito), 0),
  );
  protected readonly diferenca = computed(() => this.arredondar(this.totalExtrato() - this.totalAdquirente()));
  protected readonly percentualDiferenca = computed(() => {
    const total = this.totalAdquirente();

    return total === 0 ? 0 : this.arredondar((Math.abs(this.diferenca()) / total) * 100, 4);
  });
  protected readonly conciliacaoHabilitada = computed(() =>
    this.recebimentosSelecionados().size > 0 && this.extratosSelecionados().size > 0 && !this.salvando(),
  );
  protected readonly valoresCompativeis = computed(() => Math.abs(this.diferenca()) < 0.005);

  constructor() {
    this.carregarTudo();
  }

  protected carregarTudo(): void {
    this.erro.set(null);
    this.sucesso.set(null);
    this.carregandoRecebimentos.set(true);
    this.carregandoExtratos.set(true);

    forkJoin({
      recebimentos: this.service.listarRecebimentos(this.paramsAdquirente()),
      extratos: this.service.listarLancamentosExtrato(this.paramsExtrato()),
    })
      .pipe(
        catchError(() => {
          this.erro.set('Nao foi possivel carregar os dados de conciliacao.');
          return of({ recebimentos: [], extratos: [] });
        }),
        finalize(() => {
          this.carregandoRecebimentos.set(false);
          this.carregandoExtratos.set(false);
        }),
      )
      .subscribe((resultado) => {
        this.recebimentos.set(resultado.recebimentos);
        this.extratos.set(resultado.extratos);
      });
  }

  protected aplicarFiltrosAdquirente(): void {
    this.paginaRecebimentos.set(0);
    this.carregarRecebimentos();
  }

  protected aplicarFiltrosExtrato(): void {
    this.paginaExtratos.set(0);
    this.carregarExtratos();
  }

  protected limparFiltrosAdquirente(): void {
    this.filtrosAdquirente.reset({
      dataInicial: this.obterPrimeiroDiaMes(),
      dataFinal: this.obterDataHoje(),
      loja: '',
      adquirente: '',
      bandeira: '',
      modalidade: '',
      nsu: '',
      lote: '',
      valorMinimo: '',
      valorMaximo: '',
      pesquisa: '',
      somenteNaoConciliados: true,
    });
    this.aplicarFiltrosAdquirente();
  }

  protected limparFiltrosExtrato(): void {
    this.filtrosExtrato.reset({
      dataInicial: this.obterPrimeiroDiaMes(),
      dataFinal: this.obterDataHoje(),
      loja: '',
      banco: '',
      conta: '',
      historico: '',
      documento: '',
      valorMinimo: '',
      valorMaximo: '',
      pesquisa: '',
      somenteCreditos: true,
      somenteNaoConciliados: true,
    });
    this.aplicarFiltrosExtrato();
  }

  protected alternarRecebimento(item: RecebimentoAdquirente, selecionado: boolean): void {
    this.recebimentosSelecionados.update((atuais) => this.alternarSet(atuais, item.origemChave, selecionado));
  }

  protected alternarExtrato(item: LancamentoExtratoConciliacao, selecionado: boolean): void {
    this.extratosSelecionados.update((atuais) => this.alternarSet(atuais, item.idExtratoBancario, selecionado));
  }

  protected recebimentoSelecionado(item: RecebimentoAdquirente): boolean {
    return this.recebimentosSelecionados().has(item.origemChave);
  }

  protected extratoSelecionado(item: LancamentoExtratoConciliacao): boolean {
    return this.extratosSelecionados().has(item.idExtratoBancario);
  }

  protected selecionarTodosRecebimentosPagina(): void {
    this.recebimentosSelecionados.update((atuais) => {
      const proximos = new Set(atuais);
      for (const item of this.recebimentos()) {
        if (item.situacao === 'PENDENTE') {
          proximos.add(item.origemChave);
        }
      }
      return proximos;
    });
  }

  protected selecionarTodosExtratosPagina(): void {
    this.extratosSelecionados.update((atuais) => {
      const proximos = new Set(atuais);
      for (const item of this.extratos()) {
        if (item.situacao === 'PENDENTE') {
          proximos.add(item.idExtratoBancario);
        }
      }
      return proximos;
    });
  }

  protected limparSelecao(): void {
    this.recebimentosSelecionados.set(new Set());
    this.extratosSelecionados.set(new Set());
    this.validacao.set(null);
  }

  protected abrirConfirmacao(): void {
    if (!this.conciliacaoHabilitada()) {
      return;
    }
    this.validacao.set(null);
    this.confirmacaoAberta.set(true);
    this.validarSelecao();
  }

  protected fecharConfirmacao(): void {
    if (!this.salvando()) {
      this.confirmacaoAberta.set(false);
    }
  }

  protected validarSelecao(): void {
    this.service.validarSelecao(this.criarRequest())
      .pipe(catchError(() => {
        this.erro.set('Nao foi possivel validar a selecao.');
        return of(null);
      }))
      .subscribe((validacao) => this.validacao.set(validacao));
  }

  protected confirmarConciliacao(): void {
    const validacao = this.validacao();
    if (!validacao?.conciliacaoPermitida || this.salvando()) {
      return;
    }

    this.salvando.set(true);
    this.erro.set(null);
    this.sucesso.set(null);
    this.service.conciliarManualmente(this.criarRequest())
      .pipe(
        catchError(() => {
          this.erro.set('Nao foi possivel gravar a conciliacao manual.');
          return of(null);
        }),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe((resposta) => {
        if (!resposta) {
          return;
        }
        this.sucesso.set(`Conciliacao ${resposta.conciliacaoId} gravada com status ${resposta.status}.`);
        this.confirmacaoAberta.set(false);
        this.confirmacaoForm.reset({ observacao: '', justificativaDiferenca: '', usuarioResponsavel: '' });
        this.limparSelecao();
        this.carregarTudo();
      });
  }

  protected trocarAbaMobile(aba: AbaMobile): void {
    this.abaMobile.set(aba);
  }

  protected paginaAnterior(tipo: 'adquirente' | 'extrato'): void {
    if (tipo === 'adquirente') {
      this.paginaRecebimentos.update((pagina) => Math.max(0, pagina - 1));
      this.carregarRecebimentos();
      return;
    }
    this.paginaExtratos.update((pagina) => Math.max(0, pagina - 1));
    this.carregarExtratos();
  }

  protected proximaPagina(tipo: 'adquirente' | 'extrato'): void {
    if (tipo === 'adquirente') {
      this.paginaRecebimentos.update((pagina) => pagina + 1);
      this.carregarRecebimentos();
      return;
    }
    this.paginaExtratos.update((pagina) => pagina + 1);
    this.carregarExtratos();
  }

  protected formatarMoeda(valor: number | null | undefined): string {
    return this.service.formatarMoeda(valor);
  }

  protected formatarData(data: string | null | undefined): string {
    return this.service.formatarData(data);
  }

  protected trackRecebimento(_: number, item: RecebimentoAdquirente): string {
    return item.origemChave;
  }

  protected trackExtrato(_: number, item: LancamentoExtratoConciliacao): number {
    return item.idExtratoBancario;
  }

  private carregarRecebimentos(): void {
    this.carregandoRecebimentos.set(true);
    this.service.listarRecebimentos(this.paramsAdquirente())
      .pipe(
        catchError(() => {
          this.erro.set('Nao foi possivel carregar os recebimentos da adquirente.');
          return of([]);
        }),
        finalize(() => this.carregandoRecebimentos.set(false)),
      )
      .subscribe((itens) => this.recebimentos.set(itens));
  }

  private carregarExtratos(): void {
    this.carregandoExtratos.set(true);
    this.service.listarLancamentosExtrato(this.paramsExtrato())
      .pipe(
        catchError(() => {
          this.erro.set('Nao foi possivel carregar os lancamentos do extrato.');
          return of([]);
        }),
        finalize(() => this.carregandoExtratos.set(false)),
      )
      .subscribe((itens) => this.extratos.set(itens));
  }

  private paramsAdquirente(): Record<string, string | number | boolean | null | undefined> {
    return {
      ...this.filtrosAdquirente.getRawValue(),
      pagina: this.paginaRecebimentos(),
      tamanho: this.tamanhoPagina,
      ordenacao: 'dataRecebimento',
      direcao: 'desc',
    };
  }

  private paramsExtrato(): Record<string, string | number | boolean | null | undefined> {
    return {
      ...this.filtrosExtrato.getRawValue(),
      pagina: this.paginaExtratos(),
      tamanho: this.tamanhoPagina,
      ordenacao: 'dataLancamento',
      direcao: 'desc',
    };
  }

  private criarRequest(): ConciliacaoManualRequest {
    return {
      recebimentosAdquirenteIds: Array.from(this.recebimentosSelecionados()),
      lancamentosExtratoIds: Array.from(this.extratosSelecionados()),
      observacao: this.confirmacaoForm.controls.observacao.value,
      justificativaDiferenca: this.confirmacaoForm.controls.justificativaDiferenca.value,
      usuarioResponsavel: this.confirmacaoForm.controls.usuarioResponsavel.value,
    };
  }

  private alternarSet<T>(atuais: ReadonlySet<T>, valor: T, selecionado: boolean): ReadonlySet<T> {
    const proximos = new Set(atuais);
    if (selecionado) {
      proximos.add(valor);
    } else {
      proximos.delete(valor);
    }
    return proximos;
  }

  private arredondar(valor: number, casas = 2): number {
    const fator = 10 ** casas;
    return Math.round(valor * fator) / fator;
  }

  private obterPrimeiroDiaMes(): string {
    const hoje = new Date();
    return formatarDataInputLocal(new Date(hoje.getFullYear(), hoje.getMonth(), 1));
  }

  private obterDataHoje(): string {
    return formatarDataInputLocal();
  }
}
