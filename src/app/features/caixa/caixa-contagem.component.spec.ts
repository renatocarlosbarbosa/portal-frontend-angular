import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { CaixaConfiguracaoService } from './caixa-configuracao.service';
import { CaixaContagemComponent } from './caixa-contagem.component';
import { CaixaFechamentoService } from './caixa-fechamento.service';

describe('Campos de quantidade da contagem de dinheiro', () => {
  const storageKey = 'portal.caixa.fechamento.v1';
  beforeEach(() => localStorage.removeItem(storageKey));
  afterEach(() => localStorage.removeItem(storageKey));

  function criar(quantidade = 5) {
    TestBed.configureTestingModule({
      imports: [CaixaContagemComponent],
      providers: [
        provideRouter([]),
        { provide: CaixaConfiguracaoService, useValue: { buscarConfiguracao: () => of({
          denominacoes: [
            { codigo: 'NOTA_10', descricao: 'Nota de dez reais', valor: 10, ordem: 1, ativo: true },
            { codigo: 'MOEDA_1', descricao: 'Moeda de um real', valor: 1, ordem: 2, ativo: true },
          ],
          formasRecebimento: [],
        }) } },
      ],
    });
    const service = TestBed.inject(CaixaFechamentoService);
    service.atualizarQuantidade('NOTA_10', quantidade);
    service.atualizarQuantidade('MOEDA_1', 3);
    const fixture = TestBed.createComponent(CaixaContagemComponent);
    fixture.detectChanges();
    const inputs = fixture.nativeElement.querySelectorAll('input[type="number"]') as NodeListOf<HTMLInputElement>;
    return { fixture, service, inputs };
  }

  it('limpa o campo ao focar e restaura a quantidade ao sair sem digitar', () => {
    const { fixture, service, inputs } = criar();
    expect(inputs[0].value).toBe('5');
    inputs[0].focus();
    fixture.detectChanges();
    expect(inputs[0].value).toBe('');
    expect(service.totalDinheiro()).toBe(53);
    inputs[0].blur();
    fixture.detectChanges();
    expect(inputs[0].value).toBe('5');
    expect(inputs[1].value).toBe('3');
    expect(service.totalDinheiro()).toBe(53);
  });

  it('substitui a quantidade digitada e recalcula o total sem afetar as outras denominacoes', () => {
    const { fixture, service, inputs } = criar();
    inputs[0].focus();
    fixture.detectChanges();
    inputs[0].value = '2';
    inputs[0].dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(service.totalDinheiro()).toBe(23);
    inputs[0].blur();
    inputs[0].focus();
    fixture.detectChanges();
    expect(inputs[0].value).toBe('');
    inputs[0].blur();
    expect(inputs[0].value).toBe('2');
    expect(service.itensContagem()[1].quantidade).toBe(3);
  });

  it('permite apagar uma quantidade explicitamente e assumir zero', () => {
    const { fixture, service, inputs } = criar();
    inputs[0].focus();
    inputs[0].value = '';
    inputs[0].dispatchEvent(new Event('input'));
    fixture.detectChanges();
    inputs[0].blur();
    fixture.detectChanges();
    expect(inputs[0].value).toBe('0');
    expect(service.totalDinheiro()).toBe(3);
  });

  it('limpa tambem os campos com quantidade zero', () => {
    const { fixture, service, inputs } = criar(0);
    expect(inputs[0].value).toBe('0');
    inputs[0].focus();
    fixture.detectChanges();
    expect(inputs[0].value).toBe('');
    inputs[0].blur();
    expect(inputs[0].value).toBe('0');
    expect(service.totalDinheiro()).toBe(3);
  });

  it('informa suprimento com centavos e mostra a diferenca sem alterar a contagem', () => {
    const { fixture, service, inputs } = criar();
    const suprimento = fixture.nativeElement.querySelector('#caixa-suprimento') as HTMLInputElement;
    suprimento.value = '20,15';
    suprimento.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(service.suprimento()).toBe(20.15);
    expect(service.totalDinheiroContado()).toBe(53);
    expect(service.totalDinheiro()).toBe(32.85);
    expect(inputs[0].value).toBe('5');
    suprimento.dispatchEvent(new FocusEvent('blur'));
    fixture.detectChanges();
    expect(suprimento.value).toBe('20,15');
    const restaurado = new CaixaFechamentoService();
    expect(restaurado.totalDinheiro()).toBe(32.85);
  });

  it('rejeita suprimento invalido e permite corrigir usando ponto decimal', () => {
    const { fixture, service } = criar();
    const suprimento = fixture.nativeElement.querySelector('#caixa-suprimento') as HTMLInputElement;
    const avancar = fixture.nativeElement.querySelectorAll('footer button')[1] as HTMLButtonElement;
    for (const valor of ['-10', 'abc', '20,123']) {
      suprimento.value = valor;
      suprimento.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      expect(suprimento.getAttribute('aria-invalid')).toBe('true');
      expect(avancar.disabled).toBe(true);
      expect(service.suprimento()).toBe(0);
    }
    suprimento.value = '20.15';
    suprimento.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(avancar.disabled).toBe(false);
    expect(service.totalDinheiro()).toBe(32.85);
  });
});
