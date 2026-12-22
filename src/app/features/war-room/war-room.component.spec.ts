import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { ClassificacaoProdutoService } from '../../shared/filtro-classificacao-produto/classificacao-produto.service';
import { WarRoomComponent } from './war-room.component';
import { WarRoomService } from './war-room.service';
import { analiseWarRoomTeste, campanhasWarRoomTeste, edicaoWarRoomTeste } from './war-room-testes.fixture';

describe('War Room sazonal', () => {
  function criar() {
    const consultar = vi.fn(() => of(analiseWarRoomTeste));
    TestBed.configureTestingModule({ imports: [WarRoomComponent], providers: [
      { provide: AuthService, useValue: { isAdmin: signal(false) } },
      { provide: ClassificacaoProdutoService, useValue: { listar: () => of([]) } },
      { provide: WarRoomService, useValue: { listarCampanhas: () => of(campanhasWarRoomTeste),
        listarLojas: () => of([{ sapLoja: 107005, nome: 'Águas Claras' }]), obterEdicao: () => of(edicaoWarRoomTeste), consultar } },
    ] });
    const fixture = TestBed.createComponent(WarRoomComponent); fixture.detectChanges();
    return { fixture, consultar, raiz: fixture.nativeElement as HTMLElement };
  }

  it('exibe somente lojas autorizadas e mantém o motivo de indicador indisponível', () => {
    const { raiz, consultar } = criar();
    const opcoesLojas = raiz.querySelector('.recortes fieldset')?.textContent;
    expect(opcoesLojas).toContain('107005'); expect(opcoesLojas).not.toContain('101260');
    expect(raiz.textContent).toContain('Sem histórico validado.'); expect(raiz.textContent).toContain('Não disponível');
    expect(raiz.textContent).not.toContain('Nova edição'); expect(consultar).toHaveBeenCalledTimes(1);
  });

  it('alterna métrica e escala sem refazer a consulta nem calcular indicadores', () => {
    const { fixture, consultar, raiz } = criar();
    const campo = raiz.querySelector<HTMLSelectElement>('.controles-graficos select')!;
    campo.value = 'giro'; campo.dispatchEvent(new Event('change')); fixture.detectChanges();
    raiz.querySelector<HTMLInputElement>('.controles-graficos input')!.click(); fixture.detectChanges();
    expect(consultar).toHaveBeenCalledTimes(1);
    expect(raiz.querySelector('.indicadores')?.textContent).toContain('50,00%');
  });

  it('abre a receita acumulada desde o início cadastrado da campanha', () => {
    const { consultar, raiz } = criar();
    expect(consultar).toHaveBeenCalledWith(edicaoWarRoomTeste.id, expect.objectContaining({
      inicio: edicaoWarRoomTeste.inicioComercial, dias: edicaoWarRoomTeste.diasAcompanhamento,
    }));
    const janela = raiz.querySelector<HTMLSelectElement>('select[formControlName="dias"]')!;
    expect(janela.selectedOptions[0].textContent).toContain('Desde o início da campanha');
    const metrica = raiz.querySelector<HTMLSelectElement>('.controles-graficos select')!;
    expect(metrica.value).toBe('faturamento');
    expect(metrica.selectedOptions[0].textContent).toContain('Receita acumulada');
  });
});
