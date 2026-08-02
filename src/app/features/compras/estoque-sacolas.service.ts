import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import {
  EstoqueSacolaResumo,
  EstoqueSacolaStatusFiltro,
  ItemSacola,
  MovimentoEstoqueSacola,
  SalvarEstoqueSacolaRequest,
} from './estoque-sacolas';

@Injectable({
  providedIn: 'root',
})
export class EstoqueSacolasService {
  private readonly httpClient = inject(HttpClient);
  private readonly baseUrl = '/api/compras/estoque-sacolas';

  listarResumo(filtros: {
    sapLoja?: number | null;
    termo?: string | null;
    statusEstoque?: EstoqueSacolaStatusFiltro | null;
    limite?: number;
  }): Observable<readonly EstoqueSacolaResumo[]> {
    const statusEstoque = filtros.statusEstoque === 'todos' ? null : filtros.statusEstoque;

    return this.httpClient.get<readonly EstoqueSacolaResumo[]>(this.baseUrl, {
      params: this.criarParams({ ...filtros, statusEstoque }),
    });
  }

  listarItens(termo?: string | null): Observable<readonly ItemSacola[]> {
    return this.httpClient.get<readonly ItemSacola[]>(`${this.baseUrl}/itens`, {
      params: this.criarParams({ termo, limite: 500 }),
    });
  }

  listarMovimentos(filtros: {
    sapLoja?: number | null;
    itemCompraId?: number | null;
    limite?: number;
  }): Observable<readonly MovimentoEstoqueSacola[]> {
    return this.httpClient.get<readonly MovimentoEstoqueSacola[]>(`${this.baseUrl}/movimentos`, {
      params: this.criarParams(filtros),
    });
  }

  salvar(payload: SalvarEstoqueSacolaRequest): Observable<EstoqueSacolaResumo> {
    return this.httpClient.post<EstoqueSacolaResumo>(this.baseUrl, payload);
  }

  formatarQuantidade(valor: number | null | undefined, unidade?: string | null): string {
    const quantidade = (valor ?? 0).toLocaleString('pt-BR', {
      maximumFractionDigits: 1,
      minimumFractionDigits: 1,
    });

    return unidade ? `${quantidade} ${unidade}` : quantidade;
  }

  formatarData(data: string | null | undefined): string {
    if (!data) {
      return '-';
    }

    return new Date(`${data}T12:00:00`).toLocaleDateString('pt-BR');
  }

  formatarDataHora(dataHora: string | null | undefined): string {
    if (!dataHora) {
      return '-';
    }

    return new Date(dataHora).toLocaleString('pt-BR');
  }

  private criarParams(filtros: Record<string, string | number | null | undefined>): HttpParams {
    let params = new HttpParams();

    for (const [chave, valor] of Object.entries(filtros)) {
      if (valor !== null && valor !== undefined && valor !== '') {
        params = params.set(chave, String(valor));
      }
    }

    return params;
  }
}
