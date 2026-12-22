import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ClassificacaoProdutoService } from '../../shared/filtro-classificacao-produto/classificacao-produto.service';
import { WarRoomEdicaoComponent } from './war-room-edicao.component';
import { WarRoomService } from './war-room.service';
import { campanhasWarRoomTeste, edicaoWarRoomTeste } from './war-room-testes.fixture';

describe('Cadastro de edição sazonal', () => {
  function criar(conflito = false) {
    const atualizarEdicao = vi.fn(() => conflito ? throwError(() => ({ status: 409 })) : of(edicaoWarRoomTeste));
    const criarCampanha = vi.fn();
    TestBed.configureTestingModule({ imports: [WarRoomEdicaoComponent], providers: [
      { provide: WarRoomService, useValue: { atualizarEdicao, criarCampanha } },
      { provide: ClassificacaoProdutoService, useValue: { listar: () => of([]) } },
    ] });
    const fixture = TestBed.createComponent(WarRoomEdicaoComponent);
    fixture.componentRef.setInput('edicao', edicaoWarRoomTeste);
    fixture.componentRef.setInput('campanhas', campanhasWarRoomTeste);
    fixture.componentRef.setInput('lojas', edicaoWarRoomTeste.lojas);
    fixture.componentRef.setInput('visivel', true);
    fixture.detectChanges();
    const salvar = () => (fixture.componentInstance as unknown as { salvar(): void }).salvar();
    return { fixture, salvar, atualizarEdicao, criarCampanha };
  }

  it('preserva o mix congelado e os parâmetros ausentes ao alterar uma edição', () => {
    const { salvar, atualizarEdicao, criarCampanha } = criar();
    salvar();
    expect(criarCampanha).not.toHaveBeenCalled();
    expect(atualizarEdicao).toHaveBeenCalledWith(10, expect.objectContaining({
      versao: 3, classificacoes: null, skus: null, produtos: null,
      parametros: expect.objectContaining({ reservaDias: null, prazoTransferenciaDias: null }),
    }));
  });

  it('explica conflito de versão e mantém o formulário disponível para revisão', () => {
    const { fixture, salvar } = criar(true);
    salvar(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('alterada por outra pessoa');
    expect(fixture.nativeElement.querySelector('button[type="submit"]').disabled).toBe(false);
  });
});
