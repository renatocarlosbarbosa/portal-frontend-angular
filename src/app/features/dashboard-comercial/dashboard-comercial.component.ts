import { PageHelpComponent } from '../../shared/page-help/page-help.component';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { catchError, debounceTime, finalize, of, startWith, switchMap, tap } from 'rxjs';

import {
  BarraComparativa,
  BulletValor,
  CardIndicador,
  DashboardComercial,
  DonutValor,
  HeatmapPonto,
  LinhaResumoLoja,
  PontoSerie,
  ProdutoTop,
  RankingValor,
  SerieTemporal,
  TipoValorIndicador,
} from './dashboard-comercial';
import { DashboardComercialService } from './dashboard-comercial.service';
import { formatarDataInputLocal } from '../../shared/date-utils';

type DirecaoOrdenacao = 'asc' | 'desc';
type ColunaResumo =
  | 'loja'
  | 'valorVenda'
  | 'meta'
  | 'percentualMeta'
  | 'anoAnterior'
  | 'crescimentoAnoAnterior'
  | 'ticketMedio'
  | 'pa'
  | 'atendimentos'
  | 'margem'
  | 'lucro'
  | 'variacao'
  | 'ranking';

interface OrdenacaoResumo {
  readonly coluna: ColunaResumo;
  readonly direcao: DirecaoOrdenacao;
}

interface DrillDown {
  readonly titulo: string;
  readonly nivel: string;
  readonly linhas: readonly { titulo: string; detalhe: string; valor: string }[];
}

@Component({
  selector: 'app-dashboard-comercial',
  imports: [PageHelpComponent, ReactiveFormsModule],
  templateUrl: './dashboard-comercial.component.html',
  styleUrl: './dashboard-comercial.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComercialComponent {
  private readonly formBuilder = inject(FormBuilder);
  private readonly dashboardService = inject(DashboardComercialService);
  private readonly hoje = new Date();

  protected readonly lojas = ['101260', '101261', '101266', '107005'];
  protected readonly comparacoes = [
    { valor: 'ANO_ANTERIOR', label: 'Mesmo periodo ano anterior' },
    { valor: 'MES_ANTERIOR', label: 'Mes anterior' },
    { valor: 'SEMANA_ANTERIOR', label: 'Semana anterior' },
  ];
  protected readonly carregando = signal(true);
  protected readonly erroCarregamento = signal(false);
  protected readonly drillDown = signal<DrillDown | null>(null);
  protected readonly termoTabela = signal('');
  protected readonly ordenacao = signal<OrdenacaoResumo>({
    coluna: 'ranking',
    direcao: 'asc',
  });
  protected readonly filtros = this.formBuilder.nonNullable.group({
    dataInicial: [this.obterInicioMes()],
    dataFinal: [this.obterDataHoje()],
    comparacao: ['ANO_ANTERIOR'],
    sapLoja: [''],
    shopping: [''],
    cidade: [''],
    marca: [''],
  });
  protected readonly dashboard = toSignal(
    this.filtros.valueChanges.pipe(
      startWith(this.filtros.getRawValue()),
      debounceTime(250),
      tap(() => {
        this.carregando.set(true);
        this.erroCarregamento.set(false);
      }),
      switchMap((filtros) =>
        this.dashboardService.consultar({
          dataInicial: filtros.dataInicial ?? this.obterInicioMes(),
          dataFinal: filtros.dataFinal ?? this.obterDataHoje(),
          comparacao: (filtros.comparacao ?? 'ANO_ANTERIOR') as 'ANO_ANTERIOR' | 'MES_ANTERIOR' | 'SEMANA_ANTERIOR',
          sapLoja: filtros.sapLoja || null,
          shopping: filtros.shopping || null,
          cidade: filtros.cidade || null,
          marca: filtros.marca || null,
        }).pipe(
          catchError(() => {
            this.erroCarregamento.set(true);
            return of(null);
          }),
          finalize(() => this.carregando.set(false)),
        ),
      ),
      takeUntilDestroyed(),
    ),
    { initialValue: null as DashboardComercial | null },
  );
  protected readonly resumoOrdenado = computed(() => {
    const termo = this.termoTabela().trim().toLocaleLowerCase('pt-BR');
    const linhas = this.dashboard()?.tabela ?? [];
    const filtradas = termo
      ? linhas.filter((linha) =>
          [linha.loja, linha.shopping, linha.cidade, linha.marca].some((valor) =>
            valor.toLocaleLowerCase('pt-BR').includes(termo),
          ),
        )
      : linhas;
    const ordenacao = this.ordenacao();

    return filtradas.slice().sort((a, b) => {
      const comparacao = this.compararLinha(a, b, ordenacao.coluna);
      return ordenacao.direcao === 'asc' ? comparacao : comparacao * -1;
    });
  });
  protected readonly totalizadores = computed(() => {
    const linhas = this.resumoOrdenado();
    const valorVenda = this.somar(linhas, 'valorVenda');
    const meta = this.somar(linhas, 'meta');
    const anoAnterior = this.somar(linhas, 'anoAnterior');
    const atendimentos = linhas.reduce((total, linha) => total + linha.atendimentos, 0);
    const lucro = this.somar(linhas, 'lucro');

    return {
      valorVenda,
      meta,
      percentualMeta: this.percentual(valorVenda, meta),
      anoAnterior,
      crescimentoAnoAnterior: this.percentual(valorVenda - anoAnterior, anoAnterior),
      ticketMedio: atendimentos > 0 ? valorVenda / atendimentos : 0,
      pa: this.media(linhas, 'pa'),
      atendimentos,
      margem: this.percentual(lucro, valorVenda),
      lucro,
      variacao: this.percentual(valorVenda - anoAnterior, anoAnterior),
    };
  });
  protected readonly horasHeatmap = computed(() =>
    Array.from(new Set((this.dashboard()?.graficos.vendasPorHora ?? []).map((item) => item.hora))).sort(
      (a, b) => a - b,
    ),
  );
  protected readonly diasHeatmap = computed(() =>
    Array.from(new Set((this.dashboard()?.graficos.vendasPorHora ?? []).map((item) => item.diaSemana))),
  );

  protected atualizar(): void {
    this.filtros.patchValue({ ...this.filtros.getRawValue() });
  }

  protected aplicarHoje(): void {
    const hoje = this.obterDataHoje();
    this.filtros.patchValue({
      dataInicial: hoje,
      dataFinal: hoje,
    });
  }

  protected aplicarMesAtual(): void {
    this.filtros.patchValue({
      dataInicial: this.obterInicioMes(),
      dataFinal: this.obterDataHoje(),
    });
  }

  protected limparFiltros(): void {
    this.filtros.patchValue({
      sapLoja: '',
      shopping: '',
      cidade: '',
      marca: '',
    });
    this.termoTabela.set('');
  }

  protected filtrarLoja(loja: string): void {
    if (this.lojas.includes(loja)) {
      this.filtros.patchValue({ sapLoja: loja });
    }
  }

  protected ordenarPor(coluna: ColunaResumo): void {
    const atual = this.ordenacao();
    const direcaoInicial: DirecaoOrdenacao = coluna === 'loja' ? 'asc' : 'desc';
    this.ordenacao.set({
      coluna,
      direcao: atual.coluna === coluna ? (atual.direcao === 'asc' ? 'desc' : 'asc') : direcaoInicial,
    });
  }

  protected indicadorOrdenacao(coluna: ColunaResumo): string {
    const ordenacao = this.ordenacao();
    if (ordenacao.coluna !== coluna) {
      return '-';
    }
    return ordenacao.direcao === 'asc' ? '^' : 'v';
  }

  protected ariaSort(coluna: ColunaResumo): 'ascending' | 'descending' | 'none' {
    const ordenacao = this.ordenacao();
    if (ordenacao.coluna !== coluna) {
      return 'none';
    }
    return ordenacao.direcao === 'asc' ? 'ascending' : 'descending';
  }

  protected abrirDrillDown(card: CardIndicador): void {
    const linhas = this.resumoOrdenado().map((linha) => ({
      titulo: linha.loja,
      detalhe: `${linha.shopping} - ${linha.cidade}`,
      valor: this.formatarValor(card.tipoValor === 'meta' ? linha.percentualMeta : this.valorCardLinha(card.id, linha), card.tipoValor),
    }));
    this.drillDown.set({
      titulo: card.titulo,
      nivel: 'Vendas por loja',
      linhas,
    });
  }

  protected abrirDrillLoja(loja: string): void {
    const serie = this.dashboard()?.graficos.evolucaoVendas.find((item) => item.nome === loja);
    this.drillDown.set({
      titulo: `Loja ${loja}`,
      nivel: 'Vendas por dia',
      linhas: (serie?.pontos ?? []).map((ponto) => ({
        titulo: ponto.categoria,
        detalhe: 'Clique em um grafico por hora para refinar',
        valor: this.formatarMoeda(ponto.valor),
      })),
    });
  }

  protected fecharDrillDown(): void {
    this.drillDown.set(null);
  }

  protected exportarCsv(): void {
    this.baixarArquivo('dashboard-comercial.csv', this.montarCsv(','), 'text/csv;charset=utf-8');
  }

  protected exportarExcel(): void {
    this.baixarArquivo('dashboard-comercial.xls', this.montarCsv('\t'), 'application/vnd.ms-excel;charset=utf-8');
  }

  protected exportarPdf(): void {
    window.print();
  }

  protected formatarMoeda(valor: number | null | undefined): string {
    return this.dashboardService.formatarMoeda(valor);
  }

  protected formatarNumero(valor: number | null | undefined, casas = 0): string {
    return this.dashboardService.formatarNumero(valor, casas);
  }

  protected formatarPercentual(valor: number | null | undefined, casas = 1): string {
    return this.dashboardService.formatarPercentual(valor, casas);
  }

  protected formatarDataHora(valor: string | null | undefined): string {
    return this.dashboardService.formatarDataHora(valor);
  }

  protected formatarValor(valor: number | null | undefined, tipo: TipoValorIndicador): string {
    if (tipo === 'moeda') {
      return this.formatarMoeda(valor);
    }
    if (tipo === 'percentual' || tipo === 'meta') {
      return this.formatarPercentual(valor, 1);
    }
    return this.formatarNumero(valor, tipo === 'decimal' ? 2 : 0);
  }

  protected trackCard(_: number, card: CardIndicador): string {
    return card.id;
  }

  protected trackSerie(_: number, serie: SerieTemporal): string {
    return serie.nome;
  }

  protected trackPonto(_: number, ponto: PontoSerie): string {
    return `${ponto.categoria}-${ponto.valor}`;
  }

  protected trackRanking(_: number, item: RankingValor): string {
    return item.label;
  }

  protected trackDonut(_: number, item: DonutValor): string {
    return item.label;
  }

  protected trackBarra(_: number, item: BarraComparativa): string {
    return item.categoria;
  }

  protected trackBullet(_: number, item: BulletValor): string {
    return item.label;
  }

  protected trackProduto(_: number, item: ProdutoTop): string {
    return `${item.codigoSap}-${item.descricao}`;
  }

  protected trackLinha(_: number, item: LinhaResumoLoja): string {
    return item.loja;
  }

  protected sparklinePontos(valores: readonly number[]): string {
    return this.montarPolyline(valores, 116, 38);
  }

  protected linhaPontos(serie: SerieTemporal): string {
    return this.montarPolyline(serie.pontos.map((ponto) => ponto.valor), 320, 118);
  }

  protected areaPontos(pontos: readonly PontoSerie[]): string {
    const linha = this.montarPolyline(pontos.map((ponto) => ponto.valor), 320, 118);
    return linha ? `0,118 ${linha} 320,118` : '';
  }

  protected valoresPontos(pontos: readonly PontoSerie[]): readonly number[] {
    return pontos.map((ponto) => ponto.valor);
  }

  protected barraPercentual(valor: number, maximo: number): number {
    if (!maximo) {
      return 0;
    }
    return Math.max(3, Math.min(100, (valor / maximo) * 100));
  }

  protected maximoRanking(dados: readonly RankingValor[] | readonly ProdutoTop[]): number {
    return Math.max(...dados.map((item) => item.valor), 0);
  }

  protected maximoComparativo(dados: readonly BarraComparativa[]): number {
    return Math.max(...dados.flatMap((item) => [item.atual, item.anterior]), 0);
  }

  protected valorHeatmap(dia: string, hora: number): number {
    return this.dashboard()?.graficos.vendasPorHora.find((item) => item.diaSemana === dia && item.hora === hora)?.valor ?? 0;
  }

  protected corHeatmap(valor: number): string {
    const maximo = Math.max(...(this.dashboard()?.graficos.vendasPorHora ?? []).map((item) => item.valor), 0);
    const opacidade = maximo > 0 ? Math.max(0.12, valor / maximo) : 0.08;
    return `rgba(0, 113, 227, ${opacidade})`;
  }

  protected donutStyle(dados: readonly DonutValor[]): string {
    const cores = ['#0071e3', '#34c759', '#ff9f0a', '#af52de', '#ff3b30', '#8e8e93'];
    let acumulado = 0;
    const partes = dados.map((item, indice) => {
      const inicio = acumulado;
      acumulado += item.percentual;
      return `${cores[indice % cores.length]} ${inicio}% ${acumulado}%`;
    });
    return `conic-gradient(${partes.join(', ')})`;
  }

  private valorCardLinha(cardId: string, linha: LinhaResumoLoja): number {
    switch (cardId) {
      case 'ticket':
        return linha.ticketMedio;
      case 'atendimentos':
        return linha.atendimentos;
      case 'pa':
        return linha.pa;
      case 'margem':
        return linha.margem;
      case 'lucro':
        return linha.lucro;
      default:
        return linha.valorVenda;
    }
  }

  private compararLinha(a: LinhaResumoLoja, b: LinhaResumoLoja, coluna: ColunaResumo): number {
    if (coluna === 'loja') {
      return a.loja.localeCompare(b.loja, 'pt-BR', { numeric: true });
    }
    return Number(a[coluna]) - Number(b[coluna]);
  }

  private somar(linhas: readonly LinhaResumoLoja[], campo: 'valorVenda' | 'meta' | 'anoAnterior' | 'lucro'): number {
    return linhas.reduce((total, linha) => total + linha[campo], 0);
  }

  private media(linhas: readonly LinhaResumoLoja[], campo: 'pa'): number {
    return linhas.length ? linhas.reduce((total, linha) => total + linha[campo], 0) / linhas.length : 0;
  }

  private percentual(valor: number, base: number): number {
    return base ? (valor / base) * 100 : 0;
  }

  private montarPolyline(valores: readonly number[], largura: number, altura: number): string {
    if (!valores.length) {
      return '';
    }
    const maximo = Math.max(...valores);
    const minimo = Math.min(...valores);
    const amplitude = maximo - minimo || 1;

    return valores
      .map((valor, indice) => {
        const x = valores.length === 1 ? largura : (indice / (valores.length - 1)) * largura;
        const y = altura - ((valor - minimo) / amplitude) * (altura - 8) - 4;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }

  private montarCsv(separador: string): string {
    const cabecalho = [
      'Loja',
      'Valor Venda',
      'Meta',
      '% Meta',
      'Ano Anterior',
      '% Ano Anterior',
      'Ticket Medio',
      'PA',
      'Atendimentos',
      'Margem',
      'Lucro',
      'Variacao',
      'Ranking',
    ];
    const linhas = this.resumoOrdenado().map((linha) =>
      [
        linha.loja,
        linha.valorVenda,
        linha.meta,
        linha.percentualMeta,
        linha.anoAnterior,
        linha.crescimentoAnoAnterior,
        linha.ticketMedio,
        linha.pa,
        linha.atendimentos,
        linha.margem,
        linha.lucro,
        linha.variacao,
        linha.ranking,
      ].join(separador),
    );
    return [cabecalho.join(separador), ...linhas].join('\n');
  }

  private baixarArquivo(nome: string, conteudo: string, tipo: string): void {
    const blob = new Blob([conteudo], { type: tipo });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nome;
    link.click();
    URL.revokeObjectURL(url);
  }

  private obterDataHoje(): string {
    return formatarDataInputLocal(this.hoje);
  }

  private obterInicioMes(): string {
    return formatarDataInputLocal(new Date(this.hoje.getFullYear(), this.hoje.getMonth(), 1));
  }
}
