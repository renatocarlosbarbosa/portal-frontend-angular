export interface PontoSvg {
  readonly dia: number;
  readonly valor: number | null;
}

export interface EscalaSvg {
  readonly diaMinimo: number;
  readonly diaMaximo: number;
  readonly valorMinimo: number;
  readonly valorMaximo: number;
}

export const AREA_GRAFICO = { esquerda: 114, direita: 914, topo: 24, base: 224 } as const;

/** Escala apenas coordenadas visuais; os indicadores e séries são calculados na API. */
export function escalaDasSeries(series: readonly (readonly PontoSvg[])[]): EscalaSvg {
  const pontos = series.flat().filter(ponto => Number.isFinite(ponto.dia));
  const dias = pontos.map(ponto => ponto.dia);
  const valores = pontos.flatMap(ponto => ponto.valor !== null && Number.isFinite(ponto.valor) ? [ponto.valor] : []);
  const diaMinimo = dias.length ? Math.min(...dias) : 0;
  const maiorDia = dias.length ? Math.max(...dias) : 1;
  const diaMaximo = maiorDia === diaMinimo ? diaMinimo + 1 : maiorDia;
  const valorMinimo = Math.min(...valores, 0);
  const valorMaximo = Math.max(...valores, 0);
  return { diaMinimo, diaMaximo, valorMinimo, valorMaximo: valorMaximo === valorMinimo ? valorMinimo + 1 : valorMaximo };
}

export function coordenadaX(dia: number, escala: EscalaSvg): number {
  const amplitude = escala.diaMaximo - escala.diaMinimo || 1;
  return AREA_GRAFICO.esquerda + (dia - escala.diaMinimo) / amplitude * (AREA_GRAFICO.direita - AREA_GRAFICO.esquerda);
}

export function coordenadaY(valor: number, escala: EscalaSvg): number {
  const amplitude = escala.valorMaximo - escala.valorMinimo || 1;
  return AREA_GRAFICO.base - (valor - escala.valorMinimo) / amplitude * (AREA_GRAFICO.base - AREA_GRAFICO.topo);
}

/** Uma ausência interrompe o traçado, sem representar dado ausente como zero. */
export function caminhoSvg(pontos: readonly PontoSvg[], escala: EscalaSvg): string {
  let segmentoAberto = false;
  return pontos.map(ponto => {
    if (ponto.valor === null || !Number.isFinite(ponto.valor) || !Number.isFinite(ponto.dia)) {
      segmentoAberto = false;
      return '';
    }
    const comando = segmentoAberto ? 'L' : 'M';
    segmentoAberto = true;
    return `${comando}${coordenadaX(ponto.dia, escala).toFixed(2)},${coordenadaY(ponto.valor, escala).toFixed(2)}`;
  }).filter(Boolean).join(' ');
}

export function rotuloDiaRelativo(dia: number): string {
  return dia === 0 ? 'D0' : `D${dia > 0 ? '+' : ''}${dia}`;
}
