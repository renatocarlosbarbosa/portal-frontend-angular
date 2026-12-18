import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { FinanceiroConsultasComponent } from './financeiro-consultas.component';
import { FinanceiroConsultasService } from './financeiro-consultas.service';
import { PAINEL_FINANCEIRO_VAZIO, TipoLancamentoBancario, FinanceiroConsultasPainel, ConciliacaoExtratoOrigem } from './financeiro-consultas';

describe('Tipos de lancamento do extrato', () => {
  const tipos: readonly TipoLancamentoBancario[] = [
    { id: 1, nome: 'Aluguel', natureza: 'SAIDA', ativo: true,
      categoriaFinanceiraId: null, categoriaFinanceiraNome: null },
    { id: 2, nome: 'Tipo antigo', natureza: 'SAIDA', ativo: false,
      categoriaFinanceiraId: null, categoriaFinanceiraNome: null },
  ];

  function criarTela(listarTipos: ReturnType<typeof vi.fn>, painel: FinanceiroConsultasPainel = PAINEL_FINANCEIRO_VAZIO) {
    TestBed.configureTestingModule({
      imports: [FinanceiroConsultasComponent],
      providers: [
        { provide: ActivatedRoute, useValue: {
          data: of({ secaoFinanceira: 'extrato' }),
          snapshot: { data: { secaoFinanceira: 'extrato' } },
        } },
        { provide: FinanceiroConsultasService, useValue: {
          listarTiposLancamentoBancario: listarTipos,
          carregarPainelExtratoBancario: vi.fn(() => of(painel)),
          listarRateiosExtrato: () => of([]),
          salvarRateiosExtrato: () => of([
            { id: 1, tipoLancamentoId: 1, valor: 100, descricao: null, observacao: null },
          ]),
          formatarMoeda: FinanceiroConsultasService.prototype.formatarMoeda,
          formatarData: FinanceiroConsultasService.prototype.formatarData,
        } },
      ],
    });
    const fixture = TestBed.createComponent(FinanceiroConsultasComponent);
    fixture.detectChanges();
    return fixture;
  }

  const extrato: ConciliacaoExtratoOrigem = {
    origemTabela: 'conciliacao.extrato_bancario', origemChave: '19085', sapLoja: '101260',
    numeroConta: null, numeroBanco: null, idTransacao: null, tipoTransacao: null,
    dataTransacao: '2026-07-01', historicoTransacao: 'Pagamento', valorTransacao: -100,
    dataHoraImportacao: null, tipoLancamentoId: 1, tipoLancamentoNome: 'Aluguel',
    categoriaFinanceiraId: null, categoriaFinanceiraNome: null, origemClassificacao: null,
    classificacaoObservacao: null, dataHoraVinculacao: null,
  };

  it('consulta o extrato por debito, credito e ambos preservando os demais filtros', async () => {
    const fixture = criarTela(vi.fn().mockReturnValue(of(tipos)));
    const service = TestBed.inject(FinanceiroConsultasService);
    const select = fixture.nativeElement.querySelector('#finance-natureza') as HTMLSelectElement;
    expect(select.options.length).toBe(3);
    for (const natureza of ['SAIDA', 'ENTRADA', '']) {
      select.value = natureza;
      select.dispatchEvent(new Event('change'));
      fixture.detectChanges();
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(service.carregarPainelExtratoBancario).toHaveBeenLastCalledWith(expect.objectContaining({
          natureza: natureza || null,
          sapLoja: null,
          tipoLancamentoId: null,
        }));
      });
    }
  });

  it('mostra Rateado para um rateio carregado da API', async () => {
    const fixture = criarTela(vi.fn().mockReturnValue(of(tipos)), {
      ...PAINEL_FINANCEIRO_VAZIO, extratos: [{ ...extrato, origemClassificacao: 'RATEIO' }],
    });
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('button[title="Consultar ou editar rateio"]')?.textContent)
        .toContain('Rateado');
    });
    expect(fixture.nativeElement.querySelector('select[aria-label="Tipo de receita ou despesa"]')).toBeNull();
  });

  it('atualiza a linha principal assim que o rateio e salvo', async () => {
    const fixture = criarTela(vi.fn().mockReturnValue(of(tipos)), {
      ...PAINEL_FINANCEIRO_VAZIO, extratos: [extrato],
    });
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('button[title="Ratear lancamento"]')).toBeTruthy();
    });
    (fixture.nativeElement.querySelector('button[title="Ratear lancamento"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.rateio-actions .primary-action') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('button[title="Consultar ou editar rateio"]')?.textContent)
      .toContain('Rateado');
  });

  it('recupera o filtro e as listas de classificacao e rateio depois de falha inicial', async () => {
    const listar = vi.fn()
      .mockReturnValueOnce(throwError(() => new Error('Falha temporaria')))
      .mockReturnValue(of(tipos));
    const fixture = criarTela(listar);
    const elemento: HTMLElement = fixture.nativeElement;
    expect(elemento.querySelector('[role="alert"]')?.textContent).toContain('carregar os tipos');

    await vi.waitFor(() => {
      fixture.detectChanges();
      expect((elemento.querySelector('.refresh-button') as HTMLButtonElement).disabled).toBe(false);
    });
    (elemento.querySelector('.refresh-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(listar).toHaveBeenCalledTimes(2);
    const nomes = Array.from(elemento.querySelectorAll('#finance-type option')).map((opcao) => opcao.textContent?.trim());
    expect(nomes).toEqual(['Todos', 'Nao classificado', 'Aluguel', 'Tipo antigo']);
    const estado = fixture.componentInstance as unknown as {
      tiposLancamento: () => readonly TipoLancamentoBancario[];
      tiposRateio: () => readonly TipoLancamentoBancario[];
    };
    expect(estado.tiposLancamento()).toEqual(tipos);
    expect(estado.tiposRateio().map((tipo) => tipo.id)).toEqual([1]);
    expect(elemento.querySelector('[role="alert"]')).toBeNull();
  });

  it('preserva as opcoes existentes quando uma atualizacao falha', async () => {
    const listar = vi.fn().mockReturnValueOnce(of(tipos))
      .mockReturnValue(throwError(() => new Error('Sem conexao')));
    const fixture = criarTela(listar);
    const elemento: HTMLElement = fixture.nativeElement;
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect((elemento.querySelector('.refresh-button') as HTMLButtonElement).disabled).toBe(false);
    });
    (elemento.querySelector('.refresh-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(elemento.querySelectorAll('#finance-type option').length).toBe(4);
    expect(elemento.querySelector('[role="alert"]')?.textContent).toContain('carregar os tipos');
  });
});
