import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { ClassificacaoProdutoService } from '../../shared/filtro-classificacao-produto/classificacao-produto.service';
import { VendaProdutoResumo } from './vendas-produtos';
import { VendasProdutosComponent } from './vendas-produtos.component';
import { VendasProdutosService } from './vendas-produtos.service';

describe('Degradê nas quantidades de produtos vendidos por loja', () => {
  const lojas = ['101260', '101261', '107005'];
  function venda(idProduto: number, sapLoja: string, quantidade: number,
    campos: Partial<VendaProdutoResumo> = {}): VendaProdutoResumo {
    return { idProduto, sapLoja, quantidade, descricaoProduto: `Produto ${idProduto}`,
      dataMovimentacao: '2026-12-01', codigoSap: null, ncm: null, unidade: 'UN',
      valorTotalBruto: quantidade, valorDesconto: 0, valorTotalLiquido: quantidade,
      secaoId: 1, secaoNome: 'Chocolates', grupoId: 10, grupoNome: 'Tabletes',
      subgrupoId: 100, subgrupoNome: 'Tradicionais', ...campos };
  }
  const vendas = [
    venda(1, lojas[0], 10, { valorTotalBruto: 1000, valorTotalLiquido: 1000 }),
    venda(1, lojas[0], 5, { dataMovimentacao: '2026-12-02', valorTotalBruto: 500, valorTotalLiquido: 500 }),
    venda(1, lojas[1], 30), venda(1, lojas[2], 45),
    venda(2, lojas[0], 20), venda(2, lojas[1], 5), venda(2, lojas[2], 20),
    venda(3, lojas[0], 7), venda(3, lojas[1], 7), venda(3, lojas[2], 7),
    venda(4, lojas[0], 10),
  ];

  async function criarTela() {
    const listar = vi.fn((filtros: { sapLoja?: string | null }) => of(
      filtros.sapLoja ? vendas.filter(venda => venda.sapLoja === filtros.sapLoja) : vendas,
    ));
    TestBed.configureTestingModule({ imports: [VendasProdutosComponent], providers: [
      { provide: ClassificacaoProdutoService, useValue: { listar: () => of([]) } },
      { provide: VendasProdutosService, useValue: {
        listarVendasPorProduto: listar,
        formatarMoeda: VendasProdutosService.prototype.formatarMoeda,
        formatarQuantidade: VendasProdutosService.prototype.formatarQuantidade,
        formatarData: VendasProdutosService.prototype.formatarData,
      } },
    ] });
    const fixture = TestBed.createComponent(VendasProdutosComponent);
    const raiz: HTMLElement = fixture.nativeElement;
    const linhas = () => raiz.querySelectorAll('.report-panel > .table-wrap > table tbody tr:not(.store-total-row)');
    await vi.waitFor(() => { fixture.detectChanges(); expect(linhas()).toHaveLength(4); });
    const celulas = (idProduto: number) => Array.from(linhas())
      .find(linha => linha.querySelector('td')?.textContent?.trim() === String(idProduto))!
      .querySelectorAll<HTMLTableCellElement>('td.number-column');
    return { fixture, raiz, listar, celulas };
  }

  it('compara as quantidades consolidadas no período, sem usar faturamento nem colorir totais', async () => {
    const antes = JSON.stringify(vendas);
    const { raiz, celulas } = await criarTela();
    expect(celulas(1)[0].textContent).toContain('15,00');
    expect(celulas(1)[0].classList.contains('sales-color-0')).toBe(true);
    expect(celulas(1)[1].classList.contains('sales-color-50')).toBe(true);
    expect(celulas(1)[2].classList.contains('sales-color-100')).toBe(true);
    expect(celulas(1)[2].title).toBe('Maior quantidade vendida entre as lojas exibidas');
    expect(celulas(1)[3].className).toBe('number-column total-column');
    expect(raiz.querySelector('.report-panel > .table-wrap .store-total-row .sales-color')).toBeNull();
    expect(raiz.querySelector('.hierarchy-summary .sales-color')).toBeNull();
    expect(JSON.stringify(vendas)).toBe(antes);
  });

  it('preserva empates, deixa quantidades iguais neutras e marca lojas sem venda com zero', async () => {
    const { celulas } = await criarTela();
    expect(celulas(2)[0].classList.contains('sales-color-100')).toBe(true);
    expect(celulas(2)[1].classList.contains('sales-color-0')).toBe(true);
    expect(celulas(2)[2].classList.contains('sales-color-100')).toBe(true);
    expect(Array.from(celulas(3)).some(celula => celula.classList.contains('sales-color'))).toBe(false);
    expect(celulas(4)[0].classList.contains('sales-color-100')).toBe(true);
    expect(celulas(4)[1].classList.contains('sales-color-0')).toBe(true);
    expect(celulas(4)[2].classList.contains('sales-color-0')).toBe(true);
  });

  it('recalcula a comparação ao filtrar uma loja e restaura as cores ao voltar para todas', async () => {
    const { fixture, raiz, listar, celulas } = await criarTela();
    const seletor = raiz.querySelector<HTMLSelectElement>('#sales-store')!;
    seletor.value = lojas[0];
    seletor.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(listar).toHaveBeenLastCalledWith(expect.objectContaining({ sapLoja: lojas[0] }));
      expect(celulas(1)).toHaveLength(2);
    });
    expect(raiz.querySelectorAll('.sales-color')).toHaveLength(0);
    seletor.value = '';
    seletor.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(listar).toHaveBeenLastCalledWith(expect.objectContaining({ sapLoja: null }));
      expect(celulas(1)[2].classList.contains('sales-color-100')).toBe(true);
    });
  });
});
