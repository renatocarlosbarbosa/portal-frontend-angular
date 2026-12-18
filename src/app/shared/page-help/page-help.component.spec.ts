import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PageHelpComponent } from './page-help.component';

@Component({
  imports: [PageHelpComponent],
  template: `
    <app-page-help ajudaId="primeira-ajuda" texto="Explicacao da primeira tela.">
      <h1 id="titulo-original">Titulo original</h1>
    </app-page-help>
    <app-page-help ajudaId="segunda-ajuda" texto="Explicacao da segunda tela.">
      <h1>Outro titulo</h1>
    </app-page-help>
  `,
})
class TelaComAjuda {}

describe('PageHelpComponent', () => {
  it('preserva os titulos e associa cada botao ao seu proprio texto', () => {
    const fixture = TestBed.createComponent(TelaComAjuda);
    fixture.detectChanges();
    const elemento: HTMLElement = fixture.nativeElement;
    expect(elemento.querySelector('#titulo-original')?.textContent).toBe('Titulo original');
    const botoes = elemento.querySelectorAll('button');
    expect(botoes[0].getAttribute('aria-describedby')).toBe('primeira-ajuda');
    expect(botoes[1].getAttribute('aria-describedby')).toBe('segunda-ajuda');
    expect(elemento.querySelector('#primeira-ajuda')?.textContent).toContain('primeira tela');
    expect(elemento.querySelector('#segunda-ajuda')?.textContent).toContain('segunda tela');
  });

  it('permite dispensar com Esc e reabrir ao focar novamente', () => {
    const fixture = TestBed.createComponent(TelaComAjuda);
    fixture.detectChanges();
    const elemento: HTMLElement = fixture.nativeElement;
    const botao = elemento.querySelector('button')!;
    botao.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(elemento.querySelector('.page-help--dismissed')).toBeTruthy();
    botao.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    fixture.detectChanges();
    expect(elemento.querySelector('.page-help--dismissed')).toBeNull();
  });

  it('atualiza o texto quando a secao da tela muda', () => {
    const fixture = TestBed.createComponent(PageHelpComponent);
    fixture.componentRef.setInput('ajudaId', 'ajuda-financeira');
    fixture.componentRef.setInput('texto', 'Extrato bancario.');
    fixture.detectChanges();
    fixture.componentRef.setInput('texto', 'Contas financeiras.');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="tooltip"]').textContent).toContain('Contas financeiras.');
  });
});
