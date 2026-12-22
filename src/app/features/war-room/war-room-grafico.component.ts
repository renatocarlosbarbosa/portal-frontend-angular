import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { GraficoWarRoom, MetricaGrafico, PontoWarRoom, SerieWarRoom } from './war-room';
import { formatarDataWarRoom, formatarMoedaWarRoom, formatarNumeroWarRoom } from './war-room-formatacao';
import { AREA_GRAFICO, EscalaSvg, caminhoSvg, coordenadaX, coordenadaY, escalaDasSeries, rotuloDiaRelativo } from './war-room-grafico-svg';

export function pontosVisiveisWarRoom(serie: SerieWarRoom, corte: string): readonly PontoWarRoom[] {
  return serie.tipo === 'ATUAL' ? serie.pontos.filter(ponto => ponto.data <= corte) : serie.pontos;
}

@Component({
  selector: 'app-war-room-grafico',
  templateUrl: './war-room-grafico.component.html',
  styleUrl: './war-room-grafico.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WarRoomGraficoComponent {
  readonly grafico = input.required<GraficoWarRoom>();
  readonly corte = input.required<string>();
  readonly inicioCampanha = input<string | null>(null);
  readonly metrica = input<MetricaGrafico>('faturamento');
  readonly escalaCompartilhada = input<EscalaSvg | null>(null);
  protected readonly expandido = signal(true);
  protected readonly dica = signal<string | null>(null);
  protected readonly area = AREA_GRAFICO;
  protected readonly series = computed(() => this.grafico().series.map((serie, indice) => ({
    ...serie, indice, pontos: pontosVisiveisWarRoom(serie, this.corte()),
  })));
  protected readonly escala = computed(() => this.escalaCompartilhada() ?? escalaDasSeries(this.series().map(serie =>
    serie.pontos.map(ponto => ({ dia: ponto.diaRelativo, valor: ponto[this.metrica()] })))));
  protected readonly tituloMetrica = computed(() => ({ faturamento: 'Receita acumulada (R$)',
    unidades: 'Unidades acumuladas', giro: 'Giro acumulado (%)' })[this.metrica()]);
  protected readonly realizadoParcial = computed(() => this.series().some(serie => serie.tipo === 'ATUAL'
    && serie.pontos.some(ponto => ponto[this.metrica()] !== null && ponto.status === 'PARCIAL')));
  protected readonly linhas = computed(() => this.series().filter(serie => serie.pontos.some(ponto => ponto[this.metrica()] !== null)).map(serie => ({ ...serie,
    caminho: caminhoSvg(serie.pontos.map(ponto => ({ dia: ponto.diaRelativo, valor: ponto[this.metrica()] })), this.escala()),
    classe: `serie-${serie.indice % 8} tipo-${serie.tipo.toLowerCase()}`,
  })));
  protected readonly marcasY = computed(() => Array.from({ length: 5 }, (_, indice) => {
    const escala = this.escala();
    const valor = escala.valorMinimo + (escala.valorMaximo - escala.valorMinimo) * indice / 4;
    return { valor, y: coordenadaY(valor, escala) };
  }));
  protected readonly marcasX = computed(() => {
    const escala = this.escala();
    const intervalo = escala.diaMaximo - escala.diaMinimo;
    const passo = intervalo <= 30 ? 1 : Math.ceil(intervalo / 24);
    const dias = Array.from({ length: Math.floor(intervalo / passo) + 1 }, (_, indice) => escala.diaMinimo + indice * passo);
    return [...new Set([...dias, escala.diaMaximo])]
      .map(dia => ({ dia, x: coordenadaX(dia, escala), rotulo: rotuloDiaRelativo(dia),
        data: this.grafico().series.find(serie => serie.tipo === 'ATUAL')?.pontos.find(ponto => ponto.diaRelativo === dia)?.data ?? null }));
  });
  protected readonly rotulos = computed(() => {
    const rotulos = this.linhas().flatMap(serie => {
      const ponto = serie.pontos.filter(item => item[this.metrica()] !== null).at(-1);
      return ponto ? [{ id: serie.id, classe: serie.classe, texto: this.valor(ponto), descricao: this.descricao(serie, ponto),
        x: Math.min(this.area.direita - 112, Math.max(this.area.esquerda, this.x(ponto) - 56)),
        pontoX: this.x(ponto), pontoY: this.y(ponto), y: this.y(ponto) }] : [];
    }).sort((a, b) => a.y - b.y);
    // Reserve espaço entre as etiquetas; os pontos e as curvas mantêm suas coordenadas reais.
    for (let indice = 0; indice < rotulos.length; indice++) {
      rotulos[indice].y = Math.max(this.area.topo + 12, rotulos[indice].y,
        indice > 0 ? rotulos[indice - 1].y + 25 : this.area.topo + 12);
    }
    for (let indice = rotulos.length - 1; indice >= 0; indice--) {
      rotulos[indice].y = Math.min(rotulos[indice].y,
        indice < rotulos.length - 1 ? rotulos[indice + 1].y - 25 : this.area.base - 12);
    }
    return rotulos;
  });
  protected readonly xCorte = computed(() => {
    const pontos = this.series().filter(serie => serie.tipo === 'ATUAL').flatMap(serie => serie.pontos);
    const ponto = pontos.find(item => item.data === this.corte());
    return ponto ? coordenadaX(ponto.diaRelativo, this.escala()) : null;
  });
  protected readonly possuiValores = computed(() => this.series().some(serie =>
    serie.pontos.some(ponto => ponto[this.metrica()] !== null)));

  protected x(ponto: PontoWarRoom): number { return coordenadaX(ponto.diaRelativo, this.escala()); }
  protected y(ponto: PontoWarRoom): number { return coordenadaY(ponto[this.metrica()] ?? 0, this.escala()); }
  protected valor(ponto: PontoWarRoom): string { return this.formatar(ponto[this.metrica()]); }
  protected data(data: string): string { return formatarDataWarRoom(data); }
  protected dia(dia: number): string { return rotuloDiaRelativo(dia); }
  protected tipo(tipo: string): string {
    return ({ ATUAL: 'Realizado', HISTORICO: 'Histórico', META: 'Meta', PROJECAO: 'Projeção' } as Record<string, string>)[tipo] ?? tipo;
  }
  protected formatar(valor: number | null): string {
    return this.metrica() === 'faturamento' ? formatarMoedaWarRoom(valor)
      : this.metrica() === 'giro' && valor !== null ? `${formatarNumeroWarRoom(valor, 1)}%`
        : formatarNumeroWarRoom(valor, 2);
  }
  protected descricao(serie: SerieWarRoom, ponto: PontoWarRoom): string {
    const estado = ponto.status === 'PARCIAL' ? 'Acumulado observado; cobertura de dados ainda não confirmada.' : ponto.status;
    return `${serie.titulo}, ${this.tipo(serie.tipo)}, ${this.dia(ponto.diaRelativo)}, ${this.data(ponto.data)}: ${this.tituloMetrica()}, ${this.valor(ponto)}. ${estado}`;
  }
}
