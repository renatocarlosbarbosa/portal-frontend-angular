import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { VendasDashboardService } from './vendas-dashboard.service';
import { DiaResumoVendas, VendasResumoDiario } from './vendas-resumo-diario';

describe('Percentual médio de desconto das vendas diárias', () => {
  let service: VendasDashboardService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(VendasDashboardService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  function venda(bruto: number, liquido: number, sapLoja = '101260', data = '2026-12-20'): VendasResumoDiario {
    return { sapLoja, dataHoraMovimentacao: `${data}T12:00:00`, tipoMovimento: 'V',
      valorTotalBruto: bruto, valorTotalLiquido: liquido, cuponsEmitidos: 10,
      tiqueteMedio: liquido / 10, quantidadeProduto: 20, quantidadePorAtendimento: 2 };
  }

  function carregar(vendas: readonly VendasResumoDiario[]): readonly DiaResumoVendas[] {
    let dias: readonly DiaResumoVendas[] = [];
    service.listarResumoPorDia().subscribe(resumo => dias = resumo);
    const req = http.expectOne(req => req.url === '/api/vendas/resumo-diario');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('dias')).toBe('8');
    req.flush(vendas);
    return dias;
  }

  it('calcula sobre o bruto e exibe duas casas, inclusive ausência de desconto e desconto integral', () => {
    for (const [bruto, liquido, esperado] of [
      [1000, 900, '10,00%'], [100, 100, '0,00%'], [100, 0, '100,00%'],
      [3, 2, '33,33%'], [100, 110, '-10,00%'],
    ] as const) {
      const dia = carregar([venda(bruto, liquido)])[0];
      const indicadores = dia.lojas[0].indicadores;
      expect(indicadores.at(-2)?.label).toBe('Valor total bruto');
      expect(indicadores.at(-1)).toEqual({ label: 'Desconto médio (%)', value: esperado });
      expect(dia.totalizadores.at(-1)?.value).toBe(esperado);
    }
  });

  it('calcula o percentual do dia pelos totais bruto e líquido, ponderando lojas com volumes diferentes', () => {
    const dias = carregar([
      venda(100, 50), venda(900, 900, '101261'),
      venda(400, 320, '101260', '2026-12-19'),
    ]);
    expect(dias.find(dia => dia.data === '2026-12-20')?.totalizadores.at(-1)?.value).toBe('5,00%');
    expect(dias.find(dia => dia.data === '2026-12-19')?.totalizadores.at(-1)?.value).toBe('20,00%');
  });

  it('mostra traço quando o bruto é zero ou os valores não permitem calcular o percentual', () => {
    for (const [bruto, liquido] of [[0, 0], [0, 10], [NaN, 10], [100, Infinity]]) {
      const dia = carregar([venda(bruto, liquido)])[0];
      expect(dia.lojas[0].indicadores.at(-1)?.value).toBe('—');
      expect(dia.totalizadores.at(-1)?.value).toBe('—');
    }
  });
});
