import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Dialog } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { forkJoin, Subscription } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { formatarDataInputLocal } from '../../shared/date-utils';
import { PageHelpComponent } from '../../shared/page-help/page-help.component';
import { FiltroClassificacaoProdutoComponent } from '../../shared/filtro-classificacao-produto/filtro-classificacao-produto.component';
import { AnaliseWarRoom, Campanha, DestaqueWarRoom, Edicao, FiltrosWarRoom, IndicadorWarRoom, LojaWarRoom, MetricaGrafico } from './war-room';
import { WarRoomService } from './war-room.service';
import { WarRoomEdicaoComponent } from './war-room-edicao.component';
import { WarRoomGraficoComponent, pontosVisiveisWarRoom } from './war-room-grafico.component';
import { WarRoomDestaquesComponent } from './war-room-destaques.component';
import { escalaDasSeries } from './war-room-grafico-svg';
import { formatarDataHoraWarRoom, formatarDataWarRoom, formatarMoedaWarRoom, formatarNumeroWarRoom } from './war-room-formatacao';

@Component({
  selector: 'app-war-room',
  imports: [ReactiveFormsModule, PageHelpComponent, FiltroClassificacaoProdutoComponent, WarRoomGraficoComponent,
    WarRoomEdicaoComponent, WarRoomDestaquesComponent, Dialog, TableModule],
  templateUrl: './war-room.component.html',
  styleUrl: './war-room.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WarRoomComponent {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(WarRoomService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly admin = inject(AuthService).isAdmin;
  protected readonly hoje = formatarDataInputLocal(new Date());
  protected readonly janelas = [15, 30, 45, 60, 90, 120];
  protected readonly campanhas = signal<readonly Campanha[]>([]);
  protected readonly lojasAutorizadas = signal<readonly LojaWarRoom[]>([]);
  protected readonly edicao = signal<Edicao | null>(null);
  protected readonly analise = signal<AnaliseWarRoom | null>(null);
  protected readonly inicializando = signal(true);
  protected readonly carregandoEdicao = signal(false);
  protected readonly carregando = signal(false);
  protected readonly erro = signal('');
  protected readonly mensagem = signal('');
  protected readonly cadastroVisivel = signal(false);
  protected readonly edicaoCadastro = signal<Edicao | null>(null);
  protected readonly detalhe = signal<DestaqueWarRoom | null>(null);
  protected readonly metrica = signal<MetricaGrafico>('faturamento');
  protected readonly escalaComum = signal(true);
  private consulta?: Subscription;
  private consultaEdicao?: Subscription;
  protected readonly filtros = this.fb.nonNullable.group({
    campanhaId: [0], edicaoId: [0], corte: [this.hoje, Validators.required], dias: [-1], inicio: [''],
    lojas: this.fb.nonNullable.control<readonly number[]>([]), comparacoes: this.fb.nonNullable.control<readonly number[]>([]),
    classificacoes: this.fb.nonNullable.control<readonly string[]>([]), sku: [''],
    criterioLojas: this.fb.nonNullable.control<FiltrosWarRoom['criterioLojas']>('TODAS'),
    criterioMix: this.fb.nonNullable.control<FiltrosWarRoom['criterioMix']>('COMPLETO'),
    visualizacao: this.fb.nonNullable.control<FiltrosWarRoom['visualizacao']>('GRUPO_LOJAS'),
    ranking: [5], ordenacao: this.fb.nonNullable.control<FiltrosWarRoom['ordenacao']>('GIRO'),
  });
  private readonly campanhaSelecionada = toSignal(this.filtros.controls.campanhaId.valueChanges, { initialValue: 0 });
  protected readonly edicoes = computed(() => (this.campanhas().find(campanha => campanha.id === this.campanhaSelecionada())?.edicoes ?? [])
    .slice().sort((a, b) => b.ano - a.ano));
  protected readonly anosComparativos = computed(() => this.edicoes().filter(edicao => edicao.ano < (this.edicao()?.ano ?? 0)));
  protected readonly lojasDisponiveis = computed(() => {
    const autorizadas = new Set(this.lojasAutorizadas().map(loja => loja.sapLoja));
    return (this.edicao()?.lojas ?? []).filter(loja => autorizadas.has(loja.sapLoja)).slice().sort((a, b) => a.sapLoja - b.sapLoja);
  });
  protected readonly graficos = computed(() => (this.analise()?.graficos ?? []).slice().sort((a, b) =>
    a.sapLoja === null ? -1 : b.sapLoja === null ? 1 : a.sapLoja - b.sapLoja));
  protected readonly escalaGlobal = computed(() => escalaDasSeries(this.graficos().flatMap(grafico => grafico.series.map(serie =>
    pontosVisiveisWarRoom(serie, this.analise()!.corte).map(ponto => ({ dia: ponto.diaRelativo, valor: ponto[this.metrica()] }))))));
  protected readonly positivos = computed(() => this.analise()?.positivos.slice() ?? []);
  protected readonly indicadoresResumo = computed(() => {
    const ordem = ['FATURAMENTO', 'GIRO', 'VARIACAO', 'SSS', 'UNIDADES'];
    return ordem.flatMap(id => this.analise()?.indicadores.filter(item => item.id === id) ?? []);
  });
  protected readonly indicadoresComplementares = computed(() => (this.analise()?.indicadores ?? [])
    .filter(item => !this.indicadoresResumo().some(resumo => resumo.id === item.id)));
  protected readonly campanhaAtual = computed(() => this.campanhas().find(item => item.id === this.edicao()?.campanhaId)?.nome ?? 'Campanha');
  protected readonly negativos = computed(() => this.analise()?.negativos.slice() ?? []);
  protected readonly transferencias = computed(() => this.analise()?.transferencias.slice() ?? []);
  protected readonly lojasDetalhe = computed(() => this.detalhe()?.lojas.slice() ?? []);
  protected readonly ajuda = 'Acompanhe campanhas por edição, com vendas, estoque, metas e estimativas. Acumulados desde o início comercial; o período selecionado ajusta a janela dos gráficos. Comparações usam dias relativos a D0. Giro é exibido em percentual. Indicadores indisponíveis mantêm a explicação da fonte. Projeções são estimativas. As sugestões de transferência informam saldos estimados na chegada e a demanda remanescente do destino após a chegada; são informativas e não movimentam estoque.';

  constructor() { this.carregarCadastros(); }

  protected carregarCadastros(preferirEdicao?: number): void {
    this.inicializando.set(true); this.erro.set('');
    forkJoin({ campanhas: this.service.listarCampanhas(), lojas: this.service.listarLojas() })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: ({ campanhas, lojas }) => {
        this.campanhas.set(campanhas); this.lojasAutorizadas.set(lojas);
        this.inicializando.set(false);
        const campanha = campanhas.find(item => item.edicoes.some(edicao => edicao.id === preferirEdicao))
          ?? campanhas.find(item => item.id === this.filtros.controls.campanhaId.value)
          ?? campanhas.find(item => item.ativa) ?? campanhas[0];
        if (campanha) this.selecionarCampanha(campanha.id, preferirEdicao);
      }, error: (erro: unknown) => { this.inicializando.set(false); this.erro.set(this.mensagemErro(erro)); } });
  }
  protected selecionarCampanha(id: number, preferirEdicao?: number): void {
    this.consulta?.unsubscribe(); this.consultaEdicao?.unsubscribe(); this.carregando.set(false); this.carregandoEdicao.set(false);
    this.analise.set(null); this.edicao.set(null); this.erro.set('');
    this.filtros.controls.campanhaId.setValue(id);
    const edicoes = (this.campanhas().find(campanha => campanha.id === id)?.edicoes ?? []).slice().sort((a, b) => b.ano - a.ano);
    const edicao = edicoes.find(item => item.id === preferirEdicao) ?? edicoes.find(item => item.ativa) ?? edicoes[0];
    this.filtros.controls.edicaoId.setValue(edicao?.id ?? 0);
    if (edicao) this.carregarEdicao(edicao.id);
  }
  protected carregarEdicao(id: number): void {
    this.consultaEdicao?.unsubscribe(); this.consulta?.unsubscribe();
    this.carregando.set(false); this.analise.set(null); this.edicao.set(null); this.carregandoEdicao.set(true); this.erro.set('');
    this.consultaEdicao = this.service.obterEdicao(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: edicao => {
      this.edicao.set(edicao); this.carregandoEdicao.set(false);
      const anos = this.edicoes().filter(item => item.ano < edicao.ano).map(item => item.ano);
      this.filtros.patchValue({ edicaoId: id, corte: edicao.d0 < this.hoje ? edicao.d0 : this.hoje,
        dias: -1, inicio: edicao.inicioComercial, lojas: [], comparacoes: anos.slice(0, 1), classificacoes: [], sku: '' });
      this.consultar();
    }, error: (erro: unknown) => { this.carregandoEdicao.set(false); this.erro.set(this.mensagemErro(erro)); } });
  }
  protected consultar(): void {
    const edicao = this.edicao();
    if (!edicao) return;
    const valor = this.filtros.getRawValue();
    if (!valor.corte || (valor.dias === 0 && !valor.inicio)) { this.erro.set('Informe a data de corte e o início da janela personalizada.'); return; }
    if (valor.inicio && valor.dias === 0 && valor.inicio > valor.corte) { this.erro.set('O início da janela não pode ser posterior ao corte.'); return; }
    if (valor.visualizacao === 'LOJA' && valor.lojas.length !== 1) { this.erro.set('Selecione uma única loja para a visualização individual.'); return; }
    const filtros: FiltrosWarRoom = { corte: valor.corte, dias: valor.dias > 0 ? valor.dias : edicao.diasAcompanhamento,
      inicio: valor.dias === -1 ? edicao.inicioComercial : valor.dias === 0 ? valor.inicio : null,
      lojas: valor.lojas, comparacoes: valor.comparacoes,
      classificacoes: valor.classificacoes, sku: valor.sku, criterioLojas: valor.criterioLojas,
      criterioMix: valor.criterioMix, visualizacao: valor.visualizacao, ranking: valor.ranking, ordenacao: valor.ordenacao };
    this.consulta?.unsubscribe(); this.carregando.set(true); this.erro.set(''); this.mensagem.set('');
    this.consulta = this.service.consultar(edicao.id, filtros).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: dados => { this.analise.set(dados); this.carregando.set(false); },
      error: (erro: unknown) => { this.analise.set(null); this.carregando.set(false); this.erro.set(this.mensagemErro(erro)); },
    });
  }
  protected marcarLoja(evento: Event, loja: number): void {
    const marcado = (evento.target as HTMLInputElement).checked;
    const atuais = this.filtros.controls.lojas.value;
    this.filtros.controls.lojas.setValue(marcado ? [...atuais, loja] : atuais.filter(item => item !== loja));
  }
  protected marcarComparacao(evento: Event, ano: number): void {
    const marcado = (evento.target as HTMLInputElement).checked;
    const atuais = this.filtros.controls.comparacoes.value;
    this.filtros.controls.comparacoes.setValue(marcado ? [...atuais, ano] : atuais.filter(item => item !== ano));
  }
  protected alterarMetrica(evento: Event): void { this.metrica.set((evento.target as HTMLSelectElement).value as MetricaGrafico); }
  protected tentarNovamente(): void {
    if (this.edicao()) this.consultar();
    else if (this.filtros.controls.edicaoId.value) this.carregarEdicao(this.filtros.controls.edicaoId.value);
    else this.carregarCadastros();
  }
  protected abrirCadastro(editar: boolean): void { this.edicaoCadastro.set(editar ? this.edicao() : null); this.cadastroVisivel.set(true); }
  protected edicaoSalva(edicao: Edicao): void { this.cadastroVisivel.set(false); this.mensagem.set('Edição salva.'); this.carregarCadastros(edicao.id); }
  protected formatarIndicador(indicador: IndicadorWarRoom): string {
    if (indicador.status === 'INDISPONIVEL' || indicador.valor === null) return 'Não disponível';
    if (indicador.formato === 'MOEDA') return formatarMoedaWarRoom(indicador.valor);
    const valor = formatarNumeroWarRoom(indicador.valor, indicador.formato === 'INTEIRO' ? 0 : 2);
    return indicador.formato === 'PERCENTUAL' ? `${valor}%` : valor;
  }
  protected status(status: string): string {
    return ({ DISPONIVEL: 'Disponível', PARCIAL: 'Parcial', INDISPONIVEL: 'Indisponível' } as Record<string, string>)[status] ?? status;
  }
  protected numero(valor: number | null | undefined, casas = 2): string { return valor === null || valor === undefined ? 'N/A' : formatarNumeroWarRoom(valor, casas); }
  protected moeda(valor: number | null | undefined): string { return valor === null || valor === undefined ? 'N/A' : formatarMoedaWarRoom(valor); }
  protected percentual(valor: number | null): string { return valor === null ? 'N/A' : `${formatarNumeroWarRoom(valor, 1)}%`; }
  protected data(data: string | null | undefined): string { return formatarDataWarRoom(data); }
  protected dataHora(data: string | null | undefined): string { return formatarDataHoraWarRoom(data); }
  private mensagemErro(erro: unknown): string {
    const resposta = erro as { status?: number; error?: { mensagem?: string; message?: string } };
    if (resposta.status === 403) return 'Seu usuário não possui acesso a este recorte. Atualize as lojas e tente novamente.';
    if (resposta.status === 401) return 'Sua sessão expirou. Autentique-se novamente para consultar os dados.';
    return resposta.error?.mensagem ?? resposta.error?.message ?? 'Não foi possível carregar o War Room. Tente novamente.';
  }
}
