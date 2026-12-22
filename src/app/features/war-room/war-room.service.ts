import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  AnaliseWarRoom, Campanha, CampanhaSalvar, Edicao, EdicaoSalvar, FiltrosWarRoom,
  LojaWarRoom, PaginaWarRoom, ProdutoParticipante,
} from './war-room';

@Injectable({ providedIn: 'root' })
export class WarRoomService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/war-room';

  listarLojas() { return this.http.get<readonly LojaWarRoom[]>('/api/lojas'); }
  listarCampanhas() { return this.http.get<readonly Campanha[]>(`${this.base}/campanhas`); }
  criarCampanha(campanha: CampanhaSalvar) { return this.http.post<Campanha>(`${this.base}/campanhas`, campanha); }
  obterEdicao(id: number) { return this.http.get<Edicao>(`${this.base}/edicoes/${id}`); }
  criarEdicao(campanhaId: number, edicao: EdicaoSalvar) {
    return this.http.post<Edicao>(`${this.base}/campanhas/${campanhaId}/edicoes`, edicao);
  }
  atualizarEdicao(id: number, edicao: EdicaoSalvar) {
    return this.http.put<Edicao>(`${this.base}/edicoes/${id}`, edicao);
  }
  listarProdutos(id: number, filtros: { termo: string; classificacoes: readonly string[]; pagina: number; candidatos: boolean }) {
    let params = new HttpParams().set('pagina', filtros.pagina).set('tamanho', 30).set('candidatos', filtros.candidatos);
    if (filtros.termo.trim()) params = params.set('termo', filtros.termo.trim());
    for (const classificacao of filtros.classificacoes) params = params.append('classificacao', classificacao);
    return this.http.get<PaginaWarRoom<ProdutoParticipante>>(`${this.base}/edicoes/${id}/produtos`, { params });
  }
  consultar(id: number, filtros: FiltrosWarRoom) {
    let params = new HttpParams().set('corte', filtros.corte).set('dias', filtros.dias)
      .set('criterioLojas', filtros.criterioLojas).set('criterioMix', filtros.criterioMix)
      .set('visualizacao', filtros.visualizacao).set('ranking', filtros.ranking).set('ordenacao', filtros.ordenacao);
    if (filtros.inicio) params = params.set('inicio', filtros.inicio);
    if (filtros.sku.trim()) params = params.set('sku', filtros.sku.trim());
    for (const loja of filtros.lojas) params = params.append('loja', loja);
    for (const ano of filtros.comparacoes) params = params.append('comparacao', ano);
    for (const classificacao of filtros.classificacoes) params = params.append('classificacao', classificacao);
    return this.http.get<AnaliseWarRoom>(`${this.base}/edicoes/${id}/analise`, { params });
  }
}
