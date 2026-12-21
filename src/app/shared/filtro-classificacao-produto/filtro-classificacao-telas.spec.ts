import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Tree } from 'primeng/tree';
import { Popover } from 'primeng/popover';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { EstoqueProdutosComponent } from '../../features/estoque/estoque-produtos.component';
import { VendasProdutosComponent } from '../../features/vendas/vendas-produtos.component';
import { ClassificacaoProdutoService } from './classificacao-produto.service';
import { ClassificacaoProduto } from './classificacao-produto';
import { FiltroClassificacaoProdutoComponent } from './filtro-classificacao-produto.component';

describe('Filtro de classificação nas telas de produtos', () => {
  const itens: ClassificacaoProduto[] = [
    { secaoId: 1, secaoNome: 'Chocolates', grupoId: 10, grupoNome: 'Tabletes', subgrupoId: 100, subgrupoNome: 'Ao leite' },
    { secaoId: 1, secaoNome: 'Chocolates', grupoId: 10, grupoNome: 'Tabletes', subgrupoId: 101, subgrupoNome: 'Amargo' },
  ];
  const telas: { nome: string; componente: Type<unknown>; endpoint: string }[] = [
    { nome: 'estoque', componente: EstoqueProdutosComponent, endpoint: '/api/estoque/produtos' },
    { nome: 'produtos vendidos', componente: VendasProdutosComponent, endpoint: '/api/vendas/produtos' },
  ];

  for (const tela of telas) {
    it(`consulta ${tela.nome} somente após aplicar e permite remover a classificação`, async () => {
      TestBed.configureTestingModule({ imports: [tela.componente], providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: ClassificacaoProdutoService, useValue: { listar: () => of(itens) } },
      ] });
      const http = TestBed.inject(HttpTestingController);
      const fixture = TestBed.createComponent(tela.componente);
      fixture.detectChanges();
      await vi.waitFor(() => http.expectOne(req => req.url === tela.endpoint).flush([]));
      fixture.detectChanges();
      const popover = fixture.debugElement.query(By.directive(Popover)).componentInstance as Popover;
      popover.show(new Event('click'), fixture.nativeElement.querySelector('app-filtro-classificacao-produto button'));
      fixture.detectChanges();
      const tree = fixture.debugElement.query(By.directive(Tree)).componentInstance as Tree;
      popover.onShow.emit({});
      tree.onNodeSelect.emit({ originalEvent: new Event('click'), node: tree.value![0] });
      fixture.detectChanges();
      await new Promise(resolve => setTimeout(resolve, 420));
      http.expectNone(req => req.url === tela.endpoint);
      const filtro = fixture.debugElement.query(By.directive(FiltroClassificacaoProdutoComponent)).componentInstance as FiltroClassificacaoProdutoComponent;
      (filtro as unknown as { aplicar(): void }).aplicar();
      fixture.detectChanges();
      const filtrada = await vi.waitFor(() => http.expectOne(req => req.url === tela.endpoint));
      expect(filtrada.request.params.getAll('classificacao')?.sort()).toEqual(['1:10:100', '1:10:101']);
      filtrada.flush([]);
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('2 subgrupos selecionados');
      const raiz: HTMLElement = fixture.nativeElement;
      const botoes = raiz.querySelectorAll<HTMLButtonElement>('.secondary-action, .quick-actions button');
      const limpar = Array.from(botoes).find(botao => botao.textContent?.trim() === 'Limpar')!;
      limpar.click();
      fixture.detectChanges();
      await vi.waitFor(() => {
        const req = http.expectOne(req => req.url === tela.endpoint);
        expect(req.request.params.has('classificacao')).toBe(false);
        req.flush([]);
      });
      http.verify();
    });
  }
});
