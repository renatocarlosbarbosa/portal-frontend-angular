import {
  ClassificacaoProduto, montarArvoreClassificacao, percorrerArvore,
  prepararArvoreClassificacao, valorClassificacao,
} from './classificacao-produto';

describe('Hierarquia de classificação de produtos', () => {
  const itens: ClassificacaoProduto[] = [
    { secaoId: 1, secaoNome: 'Chocolates', grupoId: 10, grupoNome: 'Tabletes', subgrupoId: 100, subgrupoNome: 'Ao leite' },
    { secaoId: 1, secaoNome: 'Chocolates', grupoId: 10, grupoNome: 'Tabletes', subgrupoId: 101, subgrupoNome: 'Amargo' },
    { secaoId: 1, secaoNome: 'Chocolates', grupoId: 20, grupoNome: 'Bombons', subgrupoId: 200, subgrupoNome: 'Sortidos' },
    { secaoId: 2, secaoNome: 'Sazonais', grupoId: 10, grupoNome: 'Tabletes', subgrupoId: 100, subgrupoNome: 'Páscoa' },
  ];
  const arvore = montarArvoreClassificacao(itens);
  const preparar = (valores: string[], termo = '', expandidos = new Set<string>()) =>
    prepararArvoreClassificacao(arvore, new Set(valores), termo, expandidos);

  it('deduplica cadastros de lojas e distingue IDs repetidos em seções diferentes', () => {
    const nos = percorrerArvore(montarArvoreClassificacao([...itens, ...itens]));
    expect(nos.filter(no => no.leaf)).toHaveLength(4);
    expect(new Set(nos.map(no => no.key)).size).toBe(nos.length);
    expect(nos.find(no => no.key === 'g:1:10')?.data?.valores.slice().sort()).toEqual(['1:10:100', '1:10:101']);
    expect(nos.find(no => no.key === 'g:2:10')?.data?.valores).toEqual(['2:10:100']);
  });

  it('representa seção completa, grupo completo e seleção parcial dos pais', () => {
    const secao = preparar(['1:10:100', '1:10:101', '1:20:200'])[0];
    expect(secao.data?.quantidadeSelecionada).toBe(3);
    expect(secao.partialSelected).toBe(false);
    const grupo = preparar(['1:10:100', '1:10:101'])[0];
    expect(grupo.partialSelected).toBe(true);
    expect(grupo.children?.find(no => no.key === 'g:1:10')?.partialSelected).toBe(false);
    const parcial = preparar(['1:10:100'])[0];
    expect(parcial.partialSelected).toBe(true);
    expect(parcial.children?.find(no => no.key === 'g:1:10')?.partialSelected).toBe(true);
  });

  it('mantém seleções em diferentes seções', () => {
    const nos = preparar(['1:10:100', '2:10:100']);
    expect(nos.map(no => no.data?.quantidadeSelecionada)).toEqual([1, 1]);
  });

  it('pesquisa sem acentuação e caixa, mantém ancestrais e expande o caminho', () => {
    const nos = preparar(['1:10:100', '2:10:100'], 'PASCOA');
    expect(nos).toHaveLength(1);
    expect(nos[0].key).toBe('s:2');
    expect(nos[0].expanded).toBe(true);
    expect(nos[0].children?.[0].expanded).toBe(true);
    expect(nos[0].children?.[0].children?.[0].label).toBe('Páscoa');
  });

  it('pesquisa pais e preserva contagens dos descendentes ocultos', () => {
    expect(percorrerArvore(preparar([], 'Chocolates')).filter(no => no.leaf)).toHaveLength(3);
    const filtrada = preparar(['1:10:100', '1:10:101'], 'Ao leite');
    expect(filtrada[0].data?.quantidadeSelecionada).toBe(2);
    expect(filtrada[0].data?.valores).toHaveLength(3);
    expect(percorrerArvore(filtrada).filter(no => no.leaf)).toHaveLength(1);
    expect(preparar(['1:10:100', '1:10:101'])[0].data?.quantidadeSelecionada).toBe(2);
  });

  it('expandir não altera a seleção e limpar remove os estados parciais', () => {
    const expandidos = preparar(['1:10:100'], '', new Set(['s:1']));
    expect(expandidos[0].expanded).toBe(true);
    expect(expandidos[0].data?.quantidadeSelecionada).toBe(1);
    expect(percorrerArvore(preparar([])).every(no => !no.partialSelected && !no.data?.quantidadeSelecionada)).toBe(true);
  });

  it('inclui cadastro sem classificação usando IDs nulos, sem descrição como chave', () => {
    const semCadastro = { ...itens[0], secaoId: null, secaoNome: null, grupoId: null,
      grupoNome: null, subgrupoId: null, subgrupoNome: null };
    const nos = montarArvoreClassificacao([semCadastro]);
    expect(valorClassificacao(semCadastro)).toBe('null:null:null');
    expect(nos[0].label).toBe('Sem seção');
    expect(nos[0].data?.valores).toEqual(['null:null:null']);
  });
});
