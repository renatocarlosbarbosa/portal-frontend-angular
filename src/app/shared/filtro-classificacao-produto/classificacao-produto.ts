import { TreeNode } from 'primeng/api';

export interface ClassificacaoProduto {
  readonly secaoId: number | null;
  readonly secaoNome: string | null;
  readonly grupoId: number | null;
  readonly grupoNome: string | null;
  readonly subgrupoId: number | null;
  readonly subgrupoNome: string | null;
}

export interface DadosNoClassificacao {
  readonly nivel: 'secao' | 'grupo' | 'subgrupo';
  readonly valores: readonly string[];
  readonly caminho: string;
  readonly quantidadeSelecionada: number;
}

export type NoClassificacao = TreeNode<DadosNoClassificacao>;

export function valorClassificacao(item: ClassificacaoProduto): string {
  return `${item.secaoId}:${item.grupoId}:${item.subgrupoId}`;
}

export function normalizarPesquisa(valor: string): string {
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();
}

export function montarArvoreClassificacao(itens: readonly ClassificacaoProduto[]): NoClassificacao[] {
  const secoes = new Map<string, NoClassificacao>();
  const grupos = new Map<string, NoClassificacao>();
  const folhas = new Set<string>();
  const rotulo = (nome: string | null, id: number | null, nivel: string) =>
    nome?.trim() || (id === null ? `Sem ${nivel.toLocaleLowerCase('pt-BR')}` : `${nivel} ${id}`);

  for (const item of itens) {
    const valor = valorClassificacao(item);
    if (folhas.has(valor)) continue;
    folhas.add(valor);
    const secaoKey = `s:${item.secaoId}`;
    const grupoKey = `g:${item.secaoId}:${item.grupoId}`;
    const secaoNome = rotulo(item.secaoNome, item.secaoId, 'Seção');
    const grupoNome = rotulo(item.grupoNome, item.grupoId, 'Grupo');
    const subgrupoNome = rotulo(item.subgrupoNome, item.subgrupoId, 'Subgrupo');
    let secao = secoes.get(secaoKey);
    if (!secao) {
      secao = { key: secaoKey, label: secaoNome, icon: 'pi pi-folder', children: [],
        data: { nivel: 'secao', valores: [], caminho: secaoNome, quantidadeSelecionada: 0 } };
      secoes.set(secaoKey, secao);
    }
    let grupo = grupos.get(grupoKey);
    if (!grupo) {
      grupo = { key: grupoKey, label: grupoNome, icon: 'pi pi-folder', children: [],
        data: { nivel: 'grupo', valores: [], caminho: `${secaoNome} › ${grupoNome}`, quantidadeSelecionada: 0 } };
      grupos.set(grupoKey, grupo);
      secao.children!.push(grupo);
    }
    grupo.children!.push({ key: `c:${valor}`, label: subgrupoNome, leaf: true,
      data: { nivel: 'subgrupo', valores: [valor], caminho: `${secaoNome} › ${grupoNome} › ${subgrupoNome}`,
        quantidadeSelecionada: 0 } });
  }

  const completar = (nos: NoClassificacao[]): NoClassificacao[] => nos
    .sort((a, b) => (a.label ?? '').localeCompare(b.label ?? '', 'pt-BR', { sensitivity: 'base' }))
    .map(no => {
      if (no.children?.length) {
        no.children = completar(no.children);
        no.data = { ...no.data!, valores: no.children.flatMap(filho => filho.data!.valores) };
      }
      return no;
    });
  return completar([...secoes.values()]);
}

export function percorrerArvore(nos: readonly NoClassificacao[]): NoClassificacao[] {
  return nos.flatMap(no => [no, ...percorrerArvore(no.children ?? [])]);
}

/** Filtra apenas a apresentação; contagens e seleção sempre usam os descendentes completos. */
export function prepararArvoreClassificacao(
  nos: readonly NoClassificacao[], selecionados: ReadonlySet<string>, pesquisa: string,
  expandidos: ReadonlySet<string>, ancestralEncontrado = false, recolhidos: ReadonlySet<string> = new Set(),
): NoClassificacao[] {
  const termo = normalizarPesquisa(pesquisa);
  return nos.flatMap(no => {
    const encontrou = ancestralEncontrado || normalizarPesquisa(no.label ?? '').includes(termo);
    const filhos = prepararArvoreClassificacao(no.children ?? [], selecionados, termo, expandidos, encontrou, recolhidos);
    if (termo && !encontrou && !filhos.length) return [];
    const quantidadeSelecionada = no.data!.valores.filter(valor => selecionados.has(valor)).length;
    return [{ ...no, children: filhos, parent: undefined,
      expanded: termo ? filhos.length > 0 && !recolhidos.has(no.key!) : expandidos.has(no.key!),
      partialSelected: quantidadeSelecionada > 0 && quantidadeSelecionada < no.data!.valores.length,
      data: { ...no.data!, quantidadeSelecionada } }];
  });
}
