import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DashboardComponent } from './dashboard.component';
import { VendasResumoDiario } from './vendas-resumo-diario';

describe('Coluna de desconto médio nas vendas diárias', () => {
  function venda(sapLoja: string, bruto: number, liquido: number): VendasResumoDiario {
    return { sapLoja, dataHoraMovimentacao: '2026-12-20T12:00:00', tipoMovimento: 'V',
      valorTotalBruto: bruto, valorTotalLiquido: liquido, cuponsEmitidos: 10,
      tiqueteMedio: liquido / 10, quantidadeProduto: 20, quantidadePorAtendimento: 2 };
  }

  function criarTela() {
    TestBed.configureTestingModule({ imports: [DashboardComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(DashboardComponent);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(req => req.url === '/api/vendas/resumo-diario').flush([
      venda('101260', 100, 50), venda('101261', 9000, 9000), venda('107005', 100, 91),
    ]);
    fixture.detectChanges();
    const raiz: HTMLElement = fixture.nativeElement;
    raiz.querySelector<HTMLButtonElement>('.day-card__summary')!.click();
    fixture.detectChanges();
    http.verify();
    return { fixture, raiz };
  }

  it('exibe o percentual após o valor bruto na tabela e no resumo do dia', () => {
    const { raiz } = criarTela();
    const cabecalhos = raiz.querySelectorAll('thead th');
    expect(cabecalhos).toHaveLength(7);
    expect(cabecalhos[5].textContent).toContain('Valor total bruto');
    expect(cabecalhos[6].textContent).toContain('Desconto médio (%)');
    const linha = raiz.querySelector('tbody tr')!;
    expect(linha.children[6].textContent?.trim()).toBe('50,00%');
    const totalizadores = raiz.querySelectorAll('.total-item');
    expect(totalizadores).toHaveLength(6);
    expect(totalizadores[4].textContent).toContain('Valor total bruto');
    expect(totalizadores[5].textContent).toContain('Desconto médio (%)');
    expect(totalizadores[5].querySelector('strong')?.textContent).toBe('0,64%');
  });

  it('ordena a nova coluna numericamente nos dois sentidos', () => {
    const { fixture, raiz } = criarTela();
    const ordenar = raiz.querySelectorAll<HTMLButtonElement>('thead .sort-button')[6];
    const lojas = () => Array.from(raiz.querySelectorAll('tbody tr th'))
      .map(loja => loja.textContent?.trim());
    ordenar.click();
    fixture.detectChanges();
    expect(lojas()).toEqual(['101261', '107005', '101260']);
    ordenar.click();
    fixture.detectChanges();
    expect(lojas()).toEqual(['101260', '107005', '101261']);
  });
});
