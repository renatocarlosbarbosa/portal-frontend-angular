import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CaixaCartoesPixComponent } from './caixa-cartoes-pix.component';
import { CaixaFechamentoService } from './caixa-fechamento.service';

describe('Valores com centavos de Cartoes e PIX', () => {
  const storageKey = 'portal.caixa.fechamento.v1';
  beforeEach(() => localStorage.removeItem(storageKey));
  afterEach(() => localStorage.removeItem(storageKey));

  function criar(total = 0, pix = 0) {
    TestBed.configureTestingModule({ imports: [CaixaCartoesPixComponent], providers: [provideRouter([])] });
    const service = TestBed.inject(CaixaFechamentoService);
    service.atualizarRecebimentosEletronicos(total, pix);
    const fixture = TestBed.createComponent(CaixaCartoesPixComponent);
    fixture.detectChanges();
    const elemento: HTMLElement = fixture.nativeElement;
    const inputs = elemento.querySelectorAll('input') as NodeListOf<HTMLInputElement>;
    const informar = (indice: number, valor: string) => {
      inputs[indice].value = valor;
      inputs[indice].dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    return { fixture, elemento, service, inputs, informar };
  }

  it('aceita centavos com virgula e valores colados com separador de milhar', () => {
    const { fixture, inputs, service, informar } = criar();
    informar(0, '1.234,56');
    informar(1, '234,50');
    expect(service.recebimentosEletronicos().totalMaquininha).toBe(1234.56);
    expect(service.totalPix()).toBe(234.5);
    expect(service.totalCartoes()).toBe(1000.06);
    expect(service.gerarDTOBase().totalCartoes).toBe(1000.06);
    inputs[0].dispatchEvent(new FocusEvent('blur'));
    inputs[1].dispatchEvent(new FocusEvent('blur'));
    fixture.detectChanges();
    expect(inputs[0].value).toBe('1.234,56');
    expect(inputs[1].value).toBe('234,50');
  });

  it('preserva a virgula e o zero durante a digitacao dos centavos', () => {
    const { inputs, service, informar } = criar();
    for (const valor of ['1', '12', '12,', '12,0', '12,05']) {
      informar(0, valor);
      expect(inputs[0].value).toBe(valor);
    }
    expect(service.totalCartoes()).toBe(12.05);
  });

  it('aceita ponto decimal e calcula diferencas com centavos', () => {
    const { fixture, inputs, service, informar } = criar();
    informar(0, '100.25');
    informar(1, '0.10');
    expect(service.totalCartoes()).toBe(100.15);
    inputs[0].dispatchEvent(new FocusEvent('blur'));
    inputs[1].dispatchEvent(new FocusEvent('blur'));
    fixture.detectChanges();
    expect(inputs[0].value).toBe('100,25');
    expect(inputs[1].value).toBe('0,10');
  });

  it('preserva os valores validos e impede avancar com entrada invalida', () => {
    const { elemento, inputs, service, informar } = criar(12.34, 1.23);
    for (const valor of ['abc', '-10,50', '12,345', '12.345']) {
      informar(0, valor);
      expect(inputs[0].getAttribute('aria-invalid')).toBe('true');
      expect((elemento.querySelector('footer button') as HTMLButtonElement).disabled).toBe(true);
      expect(service.recebimentosEletronicos().totalMaquininha).toBe(12.34);
    }
    informar(0, '12,35');
    expect(inputs[0].getAttribute('aria-invalid')).toBeNull();
    expect((elemento.querySelector('footer button') as HTMLButtonElement).disabled).toBe(false);
    expect(service.totalCartoes()).toBe(11.12);
  });

  it('mantem os totais em centavos exatos no resumo e no DTO do fechamento', () => {
    const { service, informar } = criar();
    service.aplicarConfiguracao({ denominacoes: [
      { codigo: 'MOEDA_010', descricao: 'Dez centavos', valor: 0.1, ordem: 1, ativo: true },
      { codigo: 'MOEDA_020', descricao: 'Vinte centavos', valor: 0.2, ordem: 2, ativo: true },
    ], formasRecebimento: [] });
    service.atualizarQuantidade('MOEDA_010', 1);
    service.atualizarQuantidade('MOEDA_020', 1);
    informar(0, '0,30');
    informar(1, '0,10');
    expect(service.totalDinheiro()).toBe(0.3);
    expect(service.totalCartoes()).toBe(0.2);
    expect(service.totalGeral()).toBe(0.6);
    expect(service.gerarDTOBase().totalGeral).toBe(0.6);
  });

  it('mantem cartoes zerado quando PIX e maior que o total da maquininha', () => {
    const { elemento, service, informar } = criar();
    informar(0, '10,10');
    informar(1, '10,11');
    expect(service.totalPix()).toBe(10.11);
    expect(service.totalCartoes()).toBe(0);
    expect(elemento.querySelector('.readonly-field small')?.textContent).toContain('PIX maior');
  });

  it('exibe valores existentes com duas casas, seleciona ao focar e permite zerar', () => {
    const { fixture, inputs, service, informar } = criar(10.5, 0.05);
    expect(inputs[0].value).toBe('10,50');
    expect(inputs[1].value).toBe('0,05');
    inputs[0].focus();
    expect(inputs[0].selectionStart).toBe(0);
    expect(inputs[0].selectionEnd).toBe(inputs[0].value.length);
    informar(0, '');
    informar(1, '');
    inputs[0].dispatchEvent(new FocusEvent('blur'));
    fixture.detectChanges();
    expect(inputs[0].value).toBe('0,00');
    expect(service.totalPix()).toBe(0);
    expect(service.totalCartoes()).toBe(0);
  });
});
