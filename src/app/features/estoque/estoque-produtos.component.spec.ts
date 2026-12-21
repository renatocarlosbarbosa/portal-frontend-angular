import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { ClassificacaoProdutoService } from '../../shared/filtro-classificacao-produto/classificacao-produto.service';
import { EstoqueProdutosComponent } from './estoque-produtos.component';
import { ProdutoEstoqueLinha, ProdutoEstoqueMatriz } from './produto-estoque';
import { ProdutoEstoqueService } from './produto-estoque.service';

describe('Cores do estoque por produto e loja', () => {
  const lojas = ['101260', '101261', '101266', '107005'];
  function produto(idProduto: number, descricaoProduto: string,
    quantidadePorLoja: Readonly<Record<string, number>>): ProdutoEstoqueLinha {
    return { idProduto, descricaoProduto, quantidadePorLoja, numeroEan: null, subgrupoNome: null,
      unidadeMedidaAbreviacao: 'UN', total: Object.values(quantidadePorLoja).reduce((total, saldo) => total + saldo, 0) };
  }
  const matriz: ProdutoEstoqueMatriz = {
    lojas,
    linhas: [
      produto(1, 'Produto A', { '101260': 3, '101261': 12, '101266': 7, '107005': 12 }),
      produto(2, 'Produto B', { '101260': 20, '101261': 4, '101266': 20, '107005': 4 }),
      produto(3, 'Produto C', { '101260': 5, '101261': 5, '101266': 5, '107005': 5 }),
      produto(4, 'Produto D', { '101260': 0, '101261': 5, '101266': 2 }),
    ],
  };

  async function criarTela() {
    const listarMatriz = vi.fn(() => of(matriz));
    TestBed.configureTestingModule({ imports: [EstoqueProdutosComponent], providers: [
      { provide: ClassificacaoProdutoService, useValue: { listar: () => of([]) } },
      { provide: ProdutoEstoqueService, useValue: {
        listarMatriz, formatarQuantidade: ProdutoEstoqueService.prototype.formatarQuantidade,
      } },
    ] });
    const fixture = TestBed.createComponent(EstoqueProdutosComponent);
    const raiz: HTMLElement = fixture.nativeElement;
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(raiz.querySelectorAll('tbody tr')).toHaveLength(4);
    });
    const celulas = (idProduto: number) => {
      const linha = Array.from(raiz.querySelectorAll('tbody tr'))
        .find(linha => linha.querySelector('td')?.textContent?.trim() === String(idProduto))!;
      return linha.querySelectorAll<HTMLTableCellElement>('td.quantity-column');
    };
    return { fixture, raiz, listarMatriz, celulas };
  }

  it('colore a escala completa de cada linha, incluindo empates e zero, preservando total e ausência de registro', async () => {
    const { celulas } = await criarTela();
    expect(celulas(1)[0].classList.contains('stock-color-0')).toBe(true);
    expect(celulas(1)[1].classList.contains('stock-color-100')).toBe(true);
    expect(celulas(1)[2].classList.contains('stock-color-44')).toBe(true);
    expect(celulas(1)[2].title).toBe('Estoque intermediário entre as lojas exibidas');
    expect(celulas(1)[3].classList.contains('stock-color-100')).toBe(true);
    expect(celulas(2)[0].classList.contains('stock-color-100')).toBe(true);
    expect(celulas(2)[1].classList.contains('stock-color-0')).toBe(true);
    expect(celulas(2)[2].classList.contains('stock-color-100')).toBe(true);
    expect(celulas(2)[3].classList.contains('stock-color-0')).toBe(true);
    expect(Array.from(celulas(3)).some(celula => celula.className.includes('stock-color-'))).toBe(false);
    expect(celulas(4)[0].classList.contains('stock-color-0')).toBe(true);
    expect(celulas(4)[3].className).toBe('quantity-column');
    expect(celulas(1)[4].className).toBe('quantity-column total-column');
    expect(celulas(1)[0].textContent).toContain('Menor estoque entre as lojas exibidas');
  });

  it('inverte a marcação pelo seletor sem consultar os dados novamente nem alterar quantidades', async () => {
    const antes = JSON.stringify(matriz);
    const { fixture, raiz, celulas, listarMatriz } = await criarTela();
    const opcoes = raiz.querySelectorAll<HTMLInputElement>('#stock-colors input[type="radio"]');
    expect(opcoes).toHaveLength(2);
    expect(raiz.querySelectorAll('#stock-colors .stock-color-symbol')).toHaveLength(2);
    expect(opcoes[0].checked).toBe(true);
    opcoes[1].click();
    fixture.detectChanges();
    expect(opcoes[0].checked).toBe(false);
    expect(opcoes[1].checked).toBe(true);
    expect(celulas(1)[0].classList.contains('stock-color-100')).toBe(true);
    expect(celulas(1)[1].classList.contains('stock-color-0')).toBe(true);
    expect(celulas(1)[2].classList.contains('stock-color-56')).toBe(true);
    expect(celulas(1)[0].title).toBe('Menor estoque entre as lojas exibidas');
    expect(celulas(1)[1].title).toBe('Maior estoque entre as lojas exibidas');
    expect(listarMatriz).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(matriz)).toBe(antes);
  });

  it('retira os destaques ao exibir uma loja e os restaura ao voltar para todas', async () => {
    const { fixture, raiz, listarMatriz } = await criarTela();
    const seletor = raiz.querySelector<HTMLSelectElement>('#stock-store')!;
    seletor.value = lojas[0];
    seletor.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(raiz.querySelectorAll('.stock-color')).toHaveLength(0);
    expect(raiz.querySelectorAll('tbody tr')[0].querySelectorAll('td.quantity-column')).toHaveLength(2);
    seletor.value = 'todas';
    seletor.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(raiz.querySelectorAll('.stock-color').length).toBeGreaterThan(0);
    expect(listarMatriz).toHaveBeenCalledTimes(1);
  });
});
