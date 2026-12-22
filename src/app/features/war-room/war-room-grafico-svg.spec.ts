import { AREA_GRAFICO, caminhoSvg, coordenadaY, escalaDasSeries } from './war-room-grafico-svg';

describe('Coordenadas do gráfico sazonal', () => {
  it('usa a mesma escala entre séries e distingue magnitudes diferentes', () => {
    const escala = escalaDasSeries([[{ dia: -10, valor: 100 }], [{ dia: -10, valor: 1000 }]]);
    expect(coordenadaY(1000, escala)).toBe(AREA_GRAFICO.topo);
    expect(coordenadaY(100, escala)).toBeGreaterThan(coordenadaY(1000, escala));
    expect(escala.valorMinimo).toBe(0);
  });

  it('interrompe a linha no dado ausente, preservando zero como valor real', () => {
    const pontos = [{ dia: -3, valor: 5 }, { dia: -2, valor: null }, { dia: -1, valor: 0 }, { dia: 0, valor: 7 }];
    const caminho = caminhoSvg(pontos, escalaDasSeries([pontos]));
    expect(caminho.match(/M/g)).toHaveLength(2);
    expect(caminho.match(/L/g)).toHaveLength(1);
    expect(caminho).not.toContain('NaN');
  });

  it('mantém coordenadas finitas com séries vazias, constantes ou negativas', () => {
    for (const pontos of [[], [{ dia: 0, valor: 0 }], [{ dia: 0, valor: -10 }]]) {
      const escala = escalaDasSeries([pontos]);
      expect(Number.isFinite(coordenadaY(0, escala))).toBe(true);
      expect(caminhoSvg(pontos, escala)).not.toMatch(/NaN|Infinity/);
    }
  });
});
