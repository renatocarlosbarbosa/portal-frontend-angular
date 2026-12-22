import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Dialog } from 'primeng/dialog';
import { switchMap, of } from 'rxjs';
import { FiltroClassificacaoProdutoComponent } from '../../shared/filtro-classificacao-produto/filtro-classificacao-produto.component';
import { Campanha, Edicao, EdicaoSalvar, LojaWarRoom, ProdutoParticipante } from './war-room';
import { WarRoomService } from './war-room.service';

@Component({
  selector: 'app-war-room-edicao',
  imports: [ReactiveFormsModule, Dialog, FiltroClassificacaoProdutoComponent],
  templateUrl: './war-room-edicao.component.html',
  styleUrl: './war-room-edicao.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WarRoomEdicaoComponent {
  readonly visivel = input(false);
  readonly edicao = input<Edicao | null>(null);
  readonly campanhaId = input<number | null>(null);
  readonly campanhas = input<readonly Campanha[]>([]);
  readonly lojas = input<readonly LojaWarRoom[]>([]);
  readonly fechar = output<void>();
  readonly salvo = output<Edicao>();
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(WarRoomService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly salvando = signal(false);
  protected readonly erro = signal('');
  protected readonly produtos = signal<readonly ProdutoParticipante[]>([]);
  protected readonly selecionados = signal<readonly ProdutoParticipante[]>([]);
  protected readonly pagina = signal(0);
  protected readonly totalProdutos = signal(0);
  protected readonly carregandoProdutos = signal(false);
  protected readonly erroProdutos = signal('');
  protected readonly ultimaPagina = computed(() => (this.pagina() + 1) * 30 >= this.totalProdutos());
  protected readonly form = this.fb.nonNullable.group({
    campanhaId: [0], nomeCampanha: [''], ano: [new Date().getFullYear(), [Validators.required, Validators.min(2000), Validators.max(2200)]],
    d0: ['', Validators.required], inicioComercial: ['', Validators.required], fimComercial: ['', Validators.required],
    diasAcompanhamento: [90, [Validators.required, Validators.min(1), Validators.max(366)]], ativa: [true],
    lojas: this.fb.nonNullable.control<readonly number[]>([]), preservarMix: [false],
    classificacoes: this.fb.nonNullable.control<readonly string[]>([]), skus: [''], termoProduto: [''],
    minimoDiasObservados: this.fb.control<number | null>(null, Validators.min(1)),
    minimoAnosHistoricos: this.fb.control<number | null>(null, Validators.min(1)),
    prazoTransferenciaDias: this.fb.control<number | null>(null, Validators.min(0)),
    reservaDias: this.fb.control<number | null>(null, Validators.min(0)),
    toleranciaSobraUnidades: this.fb.control<number | null>(null, Validators.min(0)),
    toleranciaRupturaUnidades: this.fb.control<number | null>(null, Validators.min(0)),
    maximoDiasDefasagem: this.fb.control<number | null>(null, Validators.min(0)),
    metas: new FormArray<ReturnType<WarRoomEdicaoComponent['criarMeta']>>([]),
    metasDiarias: new FormArray<ReturnType<WarRoomEdicaoComponent['criarMetaDia']>>([]),
  });

  constructor() {
    effect(() => {
      if (!this.visivel()) return;
      const edicao = this.edicao();
      this.erro.set(''); this.erroProdutos.set(''); this.produtos.set([]); this.selecionados.set([]); this.totalProdutos.set(0);
      this.form.reset({ campanhaId: edicao?.campanhaId ?? this.campanhaId() ?? 0, nomeCampanha: '',
        ano: edicao?.ano ?? new Date().getFullYear(), d0: edicao?.d0 ?? '', inicioComercial: edicao?.inicioComercial ?? '',
        fimComercial: edicao?.fimComercial ?? '', diasAcompanhamento: edicao?.diasAcompanhamento ?? 90,
        ativa: edicao?.ativa ?? true, lojas: edicao?.lojas.map(loja => loja.sapLoja) ?? this.lojas().map(loja => loja.sapLoja),
        preservarMix: edicao !== null, classificacoes: [], skus: '', termoProduto: '',
        minimoDiasObservados: edicao?.parametros.minimoDiasObservados ?? null,
        minimoAnosHistoricos: edicao?.parametros.minimoAnosHistoricos ?? null,
        prazoTransferenciaDias: edicao?.parametros.prazoTransferenciaDias ?? null,
        reservaDias: edicao?.parametros.reservaDias ?? null,
        toleranciaSobraUnidades: edicao?.parametros.toleranciaSobraUnidades ?? null,
        toleranciaRupturaUnidades: edicao?.parametros.toleranciaRupturaUnidades ?? null,
        maximoDiasDefasagem: edicao?.parametros.maximoDiasDefasagem ?? null,
      });
      this.form.controls.metas.clear();
      for (const meta of edicao?.metas ?? []) this.form.controls.metas.push(this.criarMeta(meta));
      this.form.controls.metasDiarias.clear();
      for (const meta of edicao?.metasDiarias ?? []) this.form.controls.metasDiarias.push(this.criarMetaDia(meta));
    });
  }

  protected criarMeta(meta?: { sapLoja: number; faturamento: number | null; unidades: number | null; giro: number | null }) {
    return this.fb.group({ sapLoja: this.fb.nonNullable.control(meta?.sapLoja ?? this.lojas()[0]?.sapLoja ?? 0, Validators.min(1)),
      faturamento: this.fb.control<number | null>(meta?.faturamento ?? null, Validators.min(0)),
      unidades: this.fb.control<number | null>(meta?.unidades ?? null, Validators.min(0)),
      giro: this.fb.control<number | null>(meta?.giro ?? null, [Validators.min(0), Validators.max(100)]),
    });
  }
  protected criarMetaDia(meta?: { sapLoja: number; diaRelativo: number; faturamento: number | null; unidades: number | null }) {
    return this.fb.group({ sapLoja: this.fb.nonNullable.control(meta?.sapLoja ?? this.lojas()[0]?.sapLoja ?? 0, Validators.min(1)),
      diaRelativo: this.fb.nonNullable.control(meta?.diaRelativo ?? 0, Validators.required),
      faturamento: this.fb.control<number | null>(meta?.faturamento ?? null, Validators.min(0)),
      unidades: this.fb.control<number | null>(meta?.unidades ?? null, Validators.min(0)),
    });
  }
  protected adicionarMeta(): void { this.form.controls.metas.push(this.criarMeta()); }
  protected adicionarMetaDia(): void { this.form.controls.metasDiarias.push(this.criarMetaDia()); }
  protected marcarLoja(evento: Event, sapLoja: number): void {
    const marcado = (evento.target as HTMLInputElement).checked;
    const lojas = this.form.controls.lojas.value;
    this.form.controls.lojas.setValue(marcado ? [...lojas, sapLoja] : lojas.filter(loja => loja !== sapLoja));
  }
  protected selecionarProduto(evento: Event, produto: ProdutoParticipante): void {
    const marcado = (evento.target as HTMLInputElement).checked;
    this.selecionados.update(atual => marcado ? [...atual, produto] : atual.filter(item =>
      item.sapLoja !== produto.sapLoja || item.idProduto !== produto.idProduto));
  }
  protected produtoMarcado(produto: ProdutoParticipante): boolean {
    return this.selecionados().some(item => item.sapLoja === produto.sapLoja && item.idProduto === produto.idProduto);
  }
  protected buscarProdutos(pagina = 0): void {
    const id = this.edicao()?.id;
    if (!id) return;
    this.carregandoProdutos.set(true); this.erroProdutos.set('');
    this.service.listarProdutos(id, { termo: this.form.controls.termoProduto.value,
      classificacoes: this.form.controls.classificacoes.value, pagina, candidatos: true })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: dados => {
        this.produtos.set(dados.itens); this.pagina.set(dados.pagina); this.totalProdutos.set(dados.total); this.carregandoProdutos.set(false);
      }, error: () => { this.erroProdutos.set('Não foi possível consultar os produtos. Tente novamente.'); this.carregandoProdutos.set(false); } });
  }

  protected salvar(): void {
    this.form.markAllAsTouched(); this.erro.set('');
    const valor = this.form.getRawValue();
    if (this.form.invalid || !valor.lojas.length) { this.erro.set('Revise os campos e selecione ao menos uma loja.'); return; }
    if (!valor.campanhaId && !valor.nomeCampanha.trim()) { this.erro.set('Informe o nome da nova campanha.'); return; }
    if (valor.inicioComercial > valor.d0 || valor.fimComercial < valor.d0) { this.erro.set('D0 precisa estar entre o início e o fim comercial.'); return; }
    const preservar = this.edicao() !== null && valor.preservarMix;
    const skus = [...new Set(valor.skus.split(/[\n,;]+/).map(sku => sku.trim()).filter(Boolean))];
    if (!preservar && !valor.classificacoes.length && !skus.length && !this.selecionados().length) {
      this.erro.set('Informe classificações, SKUs ou produtos para compor o mix da edição.'); return;
    }
    const payload: EdicaoSalvar = { ano: valor.ano, d0: valor.d0, inicioComercial: valor.inicioComercial,
      fimComercial: valor.fimComercial, diasAcompanhamento: valor.diasAcompanhamento, ativa: valor.ativa,
      versao: this.edicao()?.versao ?? null, lojas: valor.lojas,
      classificacoes: preservar ? null : valor.classificacoes, skus: preservar ? null : skus,
      produtos: preservar ? null : this.selecionados().map(({ sapLoja, idProduto }) => ({ sapLoja, idProduto })),
      metas: valor.metas, metasDiarias: valor.metasDiarias,
      parametros: { minimoDiasObservados: valor.minimoDiasObservados, minimoAnosHistoricos: valor.minimoAnosHistoricos,
        prazoTransferenciaDias: valor.prazoTransferenciaDias, reservaDias: valor.reservaDias,
        toleranciaSobraUnidades: valor.toleranciaSobraUnidades, toleranciaRupturaUnidades: valor.toleranciaRupturaUnidades,
        maximoDiasDefasagem: valor.maximoDiasDefasagem },
    };
    this.salvando.set(true);
    const campanha = valor.campanhaId ? of(valor.campanhaId) : this.service.criarCampanha({ nome: valor.nomeCampanha.trim(), ativa: true }).pipe(
      switchMap(criada => { this.form.controls.campanhaId.setValue(criada.id); return of(criada.id); }));
    campanha.pipe(switchMap(id => this.edicao()?.id
      ? this.service.atualizarEdicao(this.edicao()!.id, payload) : this.service.criarEdicao(id, payload)),
      takeUntilDestroyed(this.destroyRef)).subscribe({ next: edicao => {
        this.salvando.set(false); this.salvo.emit(edicao);
      }, error: (erro: unknown) => {
        this.salvando.set(false);
        const resposta = erro as { status?: number; error?: { mensagem?: string; message?: string } };
        this.erro.set(resposta.status === 409 ? 'Esta edição foi alterada por outra pessoa. Feche e atualize a página antes de editar novamente.'
          : resposta.error?.mensagem ?? resposta.error?.message ?? 'Não foi possível salvar. Revise os dados e tente novamente.');
      } });
  }
}
