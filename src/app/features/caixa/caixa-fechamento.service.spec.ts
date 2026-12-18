import { CaixaConfiguracao } from './caixa-fechamento';
import { CaixaFechamentoService } from './caixa-fechamento.service';

describe('Persistencia do fechamento de caixa', () => {
  const storageKey = 'portal.caixa.fechamento.v1';
  const configuracao: CaixaConfiguracao = {
    denominacoes: [
      { codigo: 'NOTA_10', descricao: 'Dez reais', valor: 10, ordem: 1, ativo: true },
      { codigo: 'MOEDA_010', descricao: 'Dez centavos', valor: 0.1, ordem: 2, ativo: true },
    ],
    formasRecebimento: [],
  };

  beforeEach(() => localStorage.removeItem(storageKey));
  afterEach(() => localStorage.removeItem(storageKey));

  it('restaura dinheiro e eletronicos ao reabrir diretamente o resumo sem visitar a contagem', () => {
    const service = new CaixaFechamentoService();
    service.aplicarConfiguracao(configuracao);
    service.atualizarQuantidade('NOTA_10', 5);
    service.atualizarQuantidade('MOEDA_010', 3);
    service.atualizarRecebimentosEletronicos(123.45, 23.4);

    const restaurado = new CaixaFechamentoService();
    expect(restaurado.totalDinheiro()).toBe(50.3);
    expect(restaurado.totalPix()).toBe(23.4);
    expect(restaurado.totalCartoes()).toBe(100.05);
    expect(restaurado.totalGeral()).toBe(173.75);
    expect(restaurado.gerarDTOBase().itensContagem).toEqual(service.itensContagem());
    expect(restaurado.gerarDTOBase().totalDinheiro).toBe(50.3);
  });

  it('grava imediatamente a ultima quantidade mesmo sem um ciclo de renderizacao', () => {
    const service = new CaixaFechamentoService();
    service.aplicarConfiguracao(configuracao);
    service.atualizarQuantidade('NOTA_10', 1);
    service.atualizarQuantidade('NOTA_10', 7);
    expect(new CaixaFechamentoService().totalDinheiro()).toBe(70);
  });

  it('preserva quantidades de rascunhos antigos ao receber a configuracao', () => {
    localStorage.setItem(storageKey, JSON.stringify({ quantidades: { NOTA_10: 4 } }));
    const service = new CaixaFechamentoService();
    service.aplicarConfiguracao(configuracao);
    expect(service.totalDinheiro()).toBe(40);
    expect(service.suprimento()).toBe(0);
    expect(new CaixaFechamentoService().totalDinheiro()).toBe(40);
  });

  it('desconta abertura e reforcos apenas do dinheiro e do total geral', () => {
    const service = new CaixaFechamentoService();
    service.aplicarConfiguracao(configuracao);
    service.atualizarQuantidade('NOTA_10', 80);
    service.atualizarRecebimentosEletronicos(150, 50);
    service.atualizarSuprimento(200);
    expect(service.totalDinheiroContado()).toBe(800);
    expect(service.totalDinheiro()).toBe(600);
    expect(service.totalPix()).toBe(50);
    expect(service.totalCartoes()).toBe(100);
    expect(service.totalGeral()).toBe(750);
    const dto = service.gerarDTOBase();
    expect(dto.suprimento).toBe(200);
    expect(dto.totalDinheiroContado).toBe(800);
    expect(dto.totalDinheiro).toBe(600);
    expect(dto.formasRecebimento.find((forma) => forma.formaCodigo === 'DINHEIRO')?.valorCalculado).toBe(600);
  });

  it('restaura o suprimento e o desconto com centavos ao reabrir o fechamento', () => {
    const service = new CaixaFechamentoService();
    service.aplicarConfiguracao(configuracao);
    service.atualizarQuantidade('NOTA_10', 5);
    service.atualizarQuantidade('MOEDA_010', 3);
    service.atualizarSuprimento(20.15);
    const restaurado = new CaixaFechamentoService();
    expect(restaurado.suprimento()).toBe(20.15);
    expect(restaurado.totalDinheiroContado()).toBe(50.3);
    expect(restaurado.totalDinheiro()).toBe(30.15);
    expect(restaurado.totalGeral()).toBe(30.15);
  });

  it('preserva diferenca negativa sem esconde-la com zero', () => {
    const service = new CaixaFechamentoService();
    service.aplicarConfiguracao(configuracao);
    service.atualizarQuantidade('NOTA_10', 1);
    service.atualizarSuprimento(20);
    expect(service.totalDinheiro()).toBe(-10);
  });

  it('limpa o rascunho explicitamente e permite iniciar outra contagem', () => {
    const service = new CaixaFechamentoService();
    service.aplicarConfiguracao(configuracao);
    service.atualizarQuantidade('NOTA_10', 5);
    service.atualizarRecebimentosEletronicos(10, 2);
    service.atualizarSuprimento(20);
    service.limpar();
    expect(service.suprimento()).toBe(0);
    expect(service.totalGeral()).toBe(0);
    expect(localStorage.getItem(storageKey)).toBeNull();
    expect(new CaixaFechamentoService().totalGeral()).toBe(0);
    expect(service.denominacoes()).toEqual(configuracao.denominacoes);
    service.atualizarQuantidade('NOTA_10', 2);
    expect(new CaixaFechamentoService().totalDinheiro()).toBe(20);
  });
});
