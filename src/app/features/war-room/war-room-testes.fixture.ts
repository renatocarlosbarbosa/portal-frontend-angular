import { AnaliseWarRoom, Campanha, Edicao, ParametrosWarRoom } from './war-room';

export const parametrosWarRoomTeste: ParametrosWarRoom = { minimoDiasObservados: null, minimoAnosHistoricos: null,
  prazoTransferenciaDias: null, reservaDias: null, toleranciaSobraUnidades: null, toleranciaRupturaUnidades: null, maximoDiasDefasagem: null };
export const edicaoWarRoomTeste: Edicao = {
  id: 10, campanhaId: 1, nomeCampanha: 'Natal', ano: 2026, d0: '2026-12-25', inicioComercial: '2026-11-01', fimComercial: '2026-12-25',
  diasAcompanhamento: 90, ativa: true, versao: 3,
  lojas: [{ sapLoja: 107005, nome: 'Águas Claras' }, { sapLoja: 101260, nome: 'Outra loja' }],
  produtos: [], metas: [], metasDiarias: [], parametros: parametrosWarRoomTeste,
};
export const campanhasWarRoomTeste: readonly Campanha[] = [{ id: 1, nome: 'Natal', ativa: true,
  edicoes: [edicaoWarRoomTeste, { ...edicaoWarRoomTeste, id: 9, ano: 2025, d0: '2025-12-25' }] }];
export const analiseWarRoomTeste: AnaliseWarRoom = { edicaoId: 10, corte: '2026-12-20', diasRestantes: 5,
  geradoEm: '2026-12-20T12:00:00Z', atualizadoEm: null, lojas: [{ sapLoja: 107005, nome: 'Águas Claras' }],
  indicadores: [{ id: 'GIRO', titulo: 'Giro', valor: 50, formato: 'PERCENTUAL', status: 'DISPONIVEL', motivo: null },
    { id: 'PROJECAO_GIRO', titulo: 'Giro projetado', valor: null, formato: 'PERCENTUAL', status: 'INDISPONIVEL', motivo: 'Sem histórico validado.' }],
  graficos: [], positivos: [], negativos: [], transferencias: [], avisos: [], criterioComparacao: 'Dias relativos a D0', metodoProjecao: 'Sem base suficiente',
};
