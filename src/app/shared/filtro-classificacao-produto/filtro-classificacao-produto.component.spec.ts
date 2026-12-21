import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Tree } from 'primeng/tree';
import { Popover } from 'primeng/popover';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ClassificacaoProduto, percorrerArvore } from './classificacao-produto';
import { ClassificacaoProdutoService } from './classificacao-produto.service';
import { FiltroClassificacaoProdutoComponent } from './filtro-classificacao-produto.component';

describe('FiltroClassificacaoProdutoComponent', () => {
  const itens: ClassificacaoProduto[] = [
    { secaoId: 1, secaoNome: 'Chocolates', grupoId: 10, grupoNome: 'Tabletes', subgrupoId: 100, subgrupoNome: 'Ao leite' },
    { secaoId: 1, secaoNome: 'Chocolates', grupoId: 10, grupoNome: 'Tabletes', subgrupoId: 101, subgrupoNome: 'Amargo' },
    { secaoId: 2, secaoNome: 'Sazonais', grupoId: 20, grupoNome: 'Natal', subgrupoId: 200, subgrupoNome: 'Presentes' },
  ];

  function criar(listar = vi.fn(() => of(itens))) {
    TestBed.configureTestingModule({ imports: [FiltroClassificacaoProdutoComponent], providers: [
      { provide: ClassificacaoProdutoService, useValue: { listar } },
    ] });
    const fixture = TestBed.createComponent(FiltroClassificacaoProdutoComponent);
    fixture.detectChanges();
    const popover = fixture.debugElement.query(By.directive(Popover)).componentInstance as Popover;
    popover.show(new Event('click'), fixture.nativeElement.querySelector('button'));
    fixture.detectChanges();
    const tree = fixture.debugElement.query(By.directive(Tree)).componentInstance as Tree;
    const confirmar = vi.fn();
    fixture.componentInstance.aplicarSelecao.subscribe(confirmar);
    return { fixture, tree, popover, confirmar, listar };
  }

  it('seleciona seção e grupo, mostra estados parciais e só emite ao aplicar', () => {
    const { fixture, tree, popover, confirmar, listar } = criar();
    popover.onShow.emit({});
    tree.onNodeSelect.emit({ originalEvent: new Event('click'), node: tree.value![0] });
    fixture.detectChanges();
    expect(confirmar).not.toHaveBeenCalled();
    expect(tree.value![0].data.quantidadeSelecionada).toBe(2);
    expect(tree.value![0].partialSelected).toBe(false);
    tree.onNodeUnselect.emit({ originalEvent: new Event('click'), node: percorrerArvore(tree.value!).find(no => no.key === 'c:1:10:101')! });
    fixture.detectChanges();
    expect(tree.value![0].partialSelected).toBe(true);
    expect(tree.value![0].data.quantidadeSelecionada).toBe(1);
    tree.onNodeSelect.emit({ originalEvent: new Event('click'), node: tree.value![1] });
    fixture.detectChanges();
    const acao = fixture.componentInstance as unknown as { aplicar(): void };
    acao.aplicar();
    expect(confirmar).toHaveBeenCalledWith(['1:10:100', '2:20:200']);
    expect(listar).toHaveBeenCalledTimes(1);
  });

  it('preserva seleções ocultas na pesquisa e seleciona todos os descendentes de um pai filtrado', () => {
    const { fixture, tree, popover, confirmar } = criar();
    fixture.componentRef.setInput('selecionados', ['2:20:200']);
    fixture.detectChanges();
    popover.onShow.emit({});
    const acao = fixture.componentInstance as unknown as { pesquisa: { setValue(valor: string): void }; aplicar(): void };
    acao.pesquisa.setValue('Ao leite');
    fixture.detectChanges();
    expect(tree.value).toHaveLength(1);
    tree.onNodeSelect.emit({ originalEvent: new Event('click'), node: tree.value![0] });
    fixture.detectChanges();
    expect(tree.value![0].data.quantidadeSelecionada).toBe(2);
    acao.aplicar();
    expect(confirmar.mock.calls[0][0].slice().sort()).toEqual(['1:10:100', '1:10:101', '2:20:200']);
  });

  it('descarta rascunho ao fechar sem aplicar e permite limpar o filtro aplicado', () => {
    const { fixture, tree, popover, confirmar } = criar();
    fixture.componentRef.setInput('selecionados', ['1:10:100']);
    fixture.detectChanges();
    popover.onShow.emit({});
    tree.onNodeSelect.emit({ originalEvent: new Event('click'), node: tree.value![1] });
    fixture.detectChanges();
    popover.onHide.emit(new Event('hide'));
    fixture.detectChanges();
    expect(tree.value![1].data.quantidadeSelecionada).toBe(0);
    expect(confirmar).not.toHaveBeenCalled();
    const acao = fixture.componentInstance as unknown as { limpar(): void; aplicar(): void };
    acao.limpar();
    fixture.detectChanges();
    acao.aplicar();
    expect(confirmar).toHaveBeenCalledWith([]);
  });

  it('mostra chips com caminho completo e permite remover individualmente', () => {
    const { fixture, confirmar } = criar();
    fixture.componentRef.setInput('selecionados', ['1:10:100', '2:20:200']);
    fixture.componentRef.setInput('exibirChips', true);
    fixture.detectChanges();
    const botoes = fixture.nativeElement.querySelectorAll('.classificacao-produto-chips button') as NodeListOf<HTMLButtonElement>;
    expect(botoes[0].textContent).toContain('Chocolates › Tabletes › Ao leite');
    botoes[0].click();
    expect(confirmar).toHaveBeenCalledWith(['2:20:200']);
  });

  it('permite tentar novamente após falha de carregamento', () => {
    const listar = vi.fn().mockReturnValueOnce(throwError(() => new Error('Falha'))).mockReturnValueOnce(of(itens));
    const { fixture, tree } = criar(listar);
    expect(tree.value).toHaveLength(0);
    const acao = fixture.componentInstance as unknown as { carregar(): void };
    acao.carregar();
    fixture.detectChanges();
    expect(tree.value).toHaveLength(2);
    expect(listar).toHaveBeenCalledTimes(2);
  });
});
