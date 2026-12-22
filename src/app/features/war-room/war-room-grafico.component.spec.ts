import { TestBed } from '@angular/core/testing';
import { GraficoWarRoom, PontoWarRoom } from './war-room';
import { WarRoomGraficoComponent } from './war-room-grafico.component';

describe('Gráfico sazonal acessível', () => {
  function ponto(diaRelativo: number, data: string, faturamento: number | null): PontoWarRoom {
    return { diaRelativo, data, faturamento, unidades: faturamento, giro: faturamento, status: faturamento === null ? 'INDISPONIVEL' : 'DISPONIVEL' };
  }
  it('oculta realizado futuro, conserva histórico e projeção, e oferece datas em tabela', () => {
    TestBed.configureTestingModule({ imports: [WarRoomGraficoComponent] });
    const fixture = TestBed.createComponent(WarRoomGraficoComponent);
    const grafico: GraficoWarRoom = { id: 'grupo', titulo: 'Grupo', sapLoja: null, series: [
      { id: 'atual', titulo: '2026', tipo: 'ATUAL', ano: 2026, pontos: [ponto(-5, '2026-12-20', 10), ponto(-4, '2026-12-21', 999)] },
      { id: 'historico', titulo: '2025', tipo: 'HISTORICO', ano: 2025, pontos: [ponto(-4, '2025-12-21', 20)] },
      { id: 'projecao', titulo: 'Estimativa', tipo: 'PROJECAO', ano: 2026, pontos: [ponto(-4, '2026-12-21', 30)] },
    ] };
    fixture.componentRef.setInput('grafico', grafico); fixture.componentRef.setInput('corte', '2026-12-20'); fixture.detectChanges();
    const raiz: HTMLElement = fixture.nativeElement;
    const circulos = raiz.querySelectorAll('circle');
    expect(circulos).toHaveLength(3);
    expect(Array.from(circulos).some(circulo => circulo.getAttribute('aria-label')?.includes('999'))).toBe(false);
    expect(raiz.querySelector('tbody')?.textContent).toContain('21/12/2025');
    expect(raiz.querySelector('.linha-corte')).not.toBeNull();
    circulos[0].dispatchEvent(new FocusEvent('focus')); fixture.detectChanges();
    expect(raiz.querySelector('[aria-live="polite"]')?.textContent).toContain('20/12/2026');
    const recolher = raiz.querySelector<HTMLButtonElement>('header button')!;
    recolher.click(); fixture.detectChanges();
    expect(recolher.getAttribute('aria-expanded')).toBe('false'); expect(raiz.querySelector('svg')).toBeNull();
  });

  it('desenha a linha diária acumulada sem somar novamente os valores da API', () => {
    TestBed.configureTestingModule({ imports: [WarRoomGraficoComponent] });
    const fixture = TestBed.createComponent(WarRoomGraficoComponent);
    const pontos: PontoWarRoom[] = [ponto(-3, '2026-12-22', 100), ponto(-2, '2026-12-23', 100),
      ponto(-1, '2026-12-24', 250), ponto(0, '2026-12-25', null)]
      .map(item => ({ ...item, status: item.faturamento === null ? 'INDISPONIVEL' : 'PARCIAL' }));
    const grafico: GraficoWarRoom = { id: 'grupo', titulo: 'Grupo', sapLoja: null, series: [
      { id: 'atual', titulo: '2026', tipo: 'ATUAL', ano: 2026, pontos },
      { id: 'meta', titulo: 'Meta sem dados', tipo: 'META', ano: 2026, pontos: [ponto(0, '2026-12-25', null)] },
    ] };
    fixture.componentRef.setInput('grafico', grafico);
    fixture.componentRef.setInput('corte', '2026-12-24');
    fixture.componentRef.setInput('inicioCampanha', '2026-12-22');
    fixture.detectChanges();
    const raiz: HTMLElement = fixture.nativeElement;
    const caminho = raiz.querySelector('.tipo-atual .serie-linha')!.getAttribute('d')!;
    expect(caminho.match(/M/g)).toHaveLength(1);
    expect(caminho.match(/L/g)).toHaveLength(2);
    expect(raiz.querySelectorAll('circle')).toHaveLength(3);
    expect(raiz.querySelectorAll('.legenda li')).toHaveLength(1);
    expect(raiz.querySelector('.periodo')?.textContent).toContain('22/12/2026');
    expect(raiz.querySelector('.observacao')?.textContent).toContain('Acumulado observado');
    const valores = Array.from(raiz.querySelectorAll('tbody tr'), linha => linha.children[4].textContent);
    expect(valores[0]).toContain('100,00'); expect(valores[1]).toContain('100,00'); expect(valores[2]).toContain('250,00');
    expect(raiz.querySelector('svg')?.getAttribute('aria-label')).toContain('Receita acumulada');
  });
});
