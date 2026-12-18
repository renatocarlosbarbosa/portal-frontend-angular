import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ExtratoResumoComponent } from './extrato-resumo.component';
import { FinanceiroConsultasService } from './financeiro-consultas.service';
import { ExtratoResumo, ExtratoResumoFiltros } from './financeiro-consultas';

describe('Resumo do extrato', () => {
  const linhas: readonly ExtratoResumo[] = [
    { sapLoja: '101260', tipoLancamentoId: 1, tipoLancamentoNome: 'PIX', entradas: 200, saidas: 0, saldo: 200 },
    { sapLoja: '101260', tipoLancamentoId: 2, tipoLancamentoNome: 'Aluguel', entradas: 0, saidas: 70, saldo: -70 },
    { sapLoja: '101260', tipoLancamentoId: 3, tipoLancamentoNome: 'Condominio', entradas: 0, saidas: 30, saldo: -30 },
    { sapLoja: '101261', tipoLancamentoId: 1, tipoLancamentoNome: 'PIX', entradas: 100, saidas: 0, saldo: 100 },
  ];
  const showModal = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'showModal');
  const close = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'close');

  beforeAll(() => {
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: vi.fn() });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value: vi.fn() });
  });
  afterAll(() => {
    if (showModal) Object.defineProperty(HTMLDialogElement.prototype, 'showModal', showModal);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
    if (close) Object.defineProperty(HTMLDialogElement.prototype, 'close', close);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
  });

  function criar(consulta = vi.fn().mockReturnValue(of(linhas)), filtros: ExtratoResumoFiltros = {
    dataInicial: '2026-07-01', dataFinal: '2026-09-30', tipoNome: 'Todos',
  }) {
    TestBed.configureTestingModule({ providers: [{ provide: FinanceiroConsultasService, useValue: {
      listarResumoExtrato: consulta,
      formatarMoeda: FinanceiroConsultasService.prototype.formatarMoeda,
      formatarData: FinanceiroConsultasService.prototype.formatarData,
    } }] });
    const fixture = TestBed.createComponent(ExtratoResumoComponent);
    fixture.componentRef.setInput('filtros', filtros);
    fixture.componentRef.setInput('lojas', ['101260', '101261', '101266', '107005']);
    fixture.detectChanges();
    return fixture;
  }

  it('agrupa por loja e apresenta subtotais e total sem repetir o valor original rateado', () => {
    const fixture = criar();
    const elemento: HTMLElement = fixture.nativeElement;
    expect(elemento.querySelectorAll('.store-row').length).toBe(2);
    expect(elemento.querySelectorAll('.subtotal').length).toBe(2);
    const totais = Array.from(elemento.querySelectorAll('tfoot td')).map((celula) => celula.textContent);
    expect(elemento.querySelectorAll('thead th').length).toBe(2);
    expect(totais.length).toBe(3);
    expect(totais[0]).toContain('300,00');
    expect(totais[1]).toContain('100,00');
    expect(totais[2]).toContain('200,00');
    const primeiraLoja = elemento.querySelector('tbody')!;
    const rotulos = Array.from(primeiraLoja.querySelectorAll('th')).map((celula) => celula.textContent?.trim());
    expect(rotulos).toEqual(['Loja 101260', 'Entradas', 'PIX', 'Total de entradas',
      'Saídas', 'Aluguel', 'Condominio', 'Total de saídas', 'Saldo da loja 101260']);
    expect(elemento.textContent).toContain('Aluguel');
    expect(elemento.textContent).toContain('Condominio');
  });

  it('inicia com a loja da tela principal e permite trocar entre lojas e todas mantendo os outros filtros', () => {
    const filtros: ExtratoResumoFiltros = {
      dataInicial: '2026-07-01', dataFinal: '2026-09-30', sapLoja: '101260',
      tipoLancamentoId: 1, tipoNome: 'PIX', historico: 'recebimento',
    };
    const consulta = vi.fn().mockImplementation((selecionados: ExtratoResumoFiltros) =>
      of(linhas.filter((linha) => !selecionados.sapLoja || linha.sapLoja === selecionados.sapLoja)));
    const fixture = criar(consulta, filtros);
    const elemento: HTMLElement = fixture.nativeElement;
    const select = elemento.querySelector('#extrato-resumo-loja') as HTMLSelectElement;
    expect(select.value).toBe('101260');
    expect(elemento.querySelectorAll('.store-row').length).toBe(1);
    expect(select.options.length).toBe(5);

    select.value = '101261';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(consulta).toHaveBeenLastCalledWith({ ...filtros, sapLoja: '101261' });
    expect(elemento.querySelector('.store-row')?.textContent).toContain('101261');
    expect(elemento.querySelector('tfoot .saldo-geral td')?.textContent).toContain('100,00');

    select.value = '';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(consulta).toHaveBeenLastCalledWith({ ...filtros, sapLoja: null });
    expect(elemento.querySelectorAll('.store-row').length).toBe(2);
    expect(elemento.querySelector('tfoot .saldo-geral td')?.textContent).toContain('200,00');
    expect(filtros.sapLoja).toBe('101260');
  });

  it('filtra entrada, saida e ambos mesmo quando um tipo possui movimentos nos dois sentidos', () => {
    const consulta = vi.fn().mockReturnValue(of([
      { ...linhas[0], tipoLancamentoNome: 'Tipo misto', entradas: 200, saidas: 50, saldo: 150 },
      { ...linhas[1], tipoLancamentoNome: 'Somente despesas', entradas: 0, saidas: 30, saldo: -30 },
      { ...linhas[3], tipoLancamentoNome: 'Somente entradas' },
      { ...linhas[3], tipoLancamentoId: 4, tipoLancamentoNome: 'Compensado', entradas: 20, saidas: 20, saldo: 0 },
    ]));
    const fixture = criar(consulta);
    const elemento: HTMLElement = fixture.nativeElement;
    const select = elemento.querySelector('#extrato-resumo-movimento') as HTMLSelectElement;
    expect(select.value).toBe('AMBOS');
    expect(elemento.querySelector('tfoot .saldo-geral td')?.textContent).toContain('220,00');
    const mistos = Array.from(elemento.querySelectorAll('tbody th[scope="row"]'))
      .filter((celula) => celula.textContent === 'Tipo misto');
    expect(mistos.length).toBe(2);
    expect(mistos[0].closest('tr')?.querySelector('td')?.textContent).toContain('200,00');
    expect(mistos[1].closest('tr')?.querySelector('td')?.textContent).toContain('50,00');
    expect(elemento.querySelector('tfoot .total-entradas td')?.textContent).toContain('320,00');
    expect(elemento.querySelector('tfoot .total-saidas td')?.textContent).toContain('100,00');

    select.value = 'ENTRADA';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(elemento.querySelector('table')?.textContent).not.toContain('Somente despesas');
    expect(elemento.querySelector('tfoot .saldo-geral td')?.textContent).toContain('320,00');

    select.value = 'SAIDA';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(elemento.querySelector('table')?.textContent).not.toContain('Somente entradas');
    expect(elemento.querySelector('tfoot .saldo-geral td')?.textContent).toContain('-R$');
    expect(elemento.querySelector('tfoot .saldo-geral td')?.textContent).toContain('100,00');
    const misto = Array.from(elemento.querySelectorAll('tbody th[scope="row"]'))
      .find((celula) => celula.textContent === 'Tipo misto');
    expect(misto?.closest('tr')?.querySelector('td')?.textContent).toContain('50,00');
    expect(misto?.closest('tr')?.querySelector('td')?.classList.contains('negative')).toBe(true);

    select.value = 'AMBOS';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(elemento.querySelector('tfoot .saldo-geral td')?.textContent).toContain('220,00');
    expect(elemento.querySelector('table')?.textContent).toContain('Compensado');
    expect(consulta).toHaveBeenCalledTimes(1);
  });

  it('mostra vazio quando nao ha valores no movimento e permite retornar a ambos', () => {
    const fixture = criar(vi.fn().mockReturnValue(of([linhas[1]])));
    const elemento: HTMLElement = fixture.nativeElement;
    const select = elemento.querySelector('#extrato-resumo-movimento') as HTMLSelectElement;
    select.value = 'ENTRADA';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(elemento.querySelector('table')).toBeNull();
    expect(elemento.textContent).toContain('Nenhum lançamento encontrado');
    select.value = 'AMBOS';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(elemento.querySelector('tfoot .saldo-geral td')?.textContent).toContain('70,00');
    expect(elemento.querySelector('tfoot .saldo-geral td')?.classList.contains('negative')).toBe(true);
  });

  it('inicia com o movimento da tela principal e permite voltar a ambos no popup', () => {
    const consulta = vi.fn().mockReturnValue(of(linhas));
    const fixture = criar(consulta, {
      dataInicial: '2026-07-01', dataFinal: '2026-09-30', natureza: 'SAIDA',
    });
    const elemento: HTMLElement = fixture.nativeElement;
    const select = elemento.querySelector('#extrato-resumo-movimento') as HTMLSelectElement;
    expect(select.value).toBe('SAIDA');
    expect(elemento.querySelector('.entry-row')).toBeNull();
    expect(elemento.querySelector('tfoot .saldo-geral td')?.textContent).toContain('100,00');
    select.value = 'AMBOS';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(elemento.querySelector('.entry-row')).toBeTruthy();
    expect(elemento.querySelector('tfoot .saldo-geral td')?.textContent).toContain('200,00');
    expect(consulta).toHaveBeenCalledTimes(1);
  });

  it('informa falha e permite consultar novamente', () => {
    const consulta = vi.fn().mockReturnValueOnce(throwError(() => new Error('Sem conexao'))).mockReturnValue(of(linhas));
    const fixture = criar(consulta);
    const elemento: HTMLElement = fixture.nativeElement;
    expect(elemento.querySelector('[role="alert"]')).toBeTruthy();
    Array.from(elemento.querySelectorAll('button')).find((botao) => botao.textContent?.includes('Tentar'))!.click();
    fixture.detectChanges();
    expect(consulta).toHaveBeenCalledTimes(2);
    expect(elemento.querySelector('table')).toBeTruthy();
  });

  it('mostra estado vazio e permite fechar pelo teclado', () => {
    const fixture = criar(vi.fn().mockReturnValue(of([])));
    expect(fixture.nativeElement.textContent).toContain('Nenhum lançamento encontrado');
    const fechar = vi.fn();
    fixture.componentInstance.fechar.subscribe(fechar);
    fixture.nativeElement.querySelector('dialog').dispatchEvent(new Event('cancel'));
    expect(fechar).toHaveBeenCalledTimes(1);
  });
});

describe('Consulta do resumo do extrato', () => {
  it('envia debito e credito na consulta principal', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(FinanceiroConsultasService);
    const http = TestBed.inject(HttpTestingController);
    for (const natureza of ['SAIDA', 'ENTRADA']) {
      service.listarExtratoOrigem({ dataInicial: '2026-07-01', dataFinal: '2026-09-30', natureza }).subscribe();
      const request = http.expectOne((req) => req.url.endsWith('/extrato-origem'));
      expect(request.request.params.get('natureza')).toBe(natureza);
      request.flush([]);
    }
    http.verify();
  });

  it('envia os filtros para a API sem limitar o resumo aos registros da listagem', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(FinanceiroConsultasService);
    const http = TestBed.inject(HttpTestingController);
    service.listarResumoExtrato({
      dataInicial: '2026-07-01', dataFinal: '2026-09-30', sapLoja: '101260',
      tipoLancamentoId: 2, historico: 'condomínio', tipoNome: 'Condominio',
    }).subscribe();
    const request = http.expectOne((req) => req.url.endsWith('/extrato-origem/resumo'));
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('sapLoja')).toBe('101260');
    expect(request.request.params.get('tipoLancamentoId')).toBe('2');
    expect(request.request.params.get('historico')).toBe('condomínio');
    expect(request.request.params.has('limite')).toBe(false);
    expect(request.request.params.has('tipoNome')).toBe(false);
    request.flush([]);
    http.verify();
  });
});
