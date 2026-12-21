import type { TreePassThrough } from 'primeng/tree';
import type { NoClassificacao } from './classificacao-produto';

/** Padrao global e local: no PrimeNG 21, PT local nao alcanca todos os niveis aninhados. */
export const ACESSIBILIDADE_ARVORE_CLASSIFICACAO = {
  nodeToggleButton: ({ instance }) => {
    const no = (instance as { node?: NoClassificacao }).node;
    if (!no?.data?.caminho) return {};
    return { 'aria-label': `${no.expanded ? 'Recolher' : 'Expandir'} ${no.data.caminho}` };
  },
  pcNodeCheckbox: ({ instance }) => {
    const no = (instance as { node?: NoClassificacao }).node;
    if (!no?.data?.caminho) return {};
    return { input: { 'aria-label': `Selecionar ${no.data.caminho}` } };
  },
  node: ({ instance }) => {
    const no = (instance as { node?: NoClassificacao }).node;
    if (!no?.data?.caminho) return {};
    return { 'aria-checked': no.partialSelected ? 'mixed'
      : no.data.quantidadeSelecionada === no.data.valores.length ? 'true' : 'false' };
  },
} satisfies TreePassThrough;
