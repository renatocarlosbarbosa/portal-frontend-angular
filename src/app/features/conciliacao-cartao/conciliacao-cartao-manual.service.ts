import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import {
  ConciliacaoManualRequest,
  ConciliacaoManualResponse,
  LancamentoExtratoConciliacao,
  RecebimentoAdquirente,
  ValidacaoConciliacao,
} from './conciliacao-cartao-manual';

@Injectable({
  providedIn: 'root',
})
export class ConciliacaoCartaoManualService {
  private readonly httpClient = inject(HttpClient);
  private readonly baseUrl = '/api/conciliacoes-cartao';

  listarRecebimentos(
    filtros: Record<string, string | number | boolean | null | undefined>,
  ): Observable<readonly RecebimentoAdquirente[]> {
    return this.httpClient.get<readonly RecebimentoAdquirente[]>(
      `${this.baseUrl}/recebimentos-adquirente`,
      { params: this.criarParams(filtros) },
    );
  }

  listarLancamentosExtrato(
    filtros: Record<string, string | number | boolean | null | undefined>,
  ): Observable<readonly LancamentoExtratoConciliacao[]> {
    return this.httpClient.get<readonly LancamentoExtratoConciliacao[]>(
      `${this.baseUrl}/lancamentos-extrato`,
      { params: this.criarParams(filtros) },
    );
  }

  validarSelecao(request: ConciliacaoManualRequest): Observable<ValidacaoConciliacao> {
    return this.httpClient.post<ValidacaoConciliacao>(`${this.baseUrl}/validar-selecao`, request);
  }

  conciliarManualmente(request: ConciliacaoManualRequest): Observable<ConciliacaoManualResponse> {
    return this.httpClient.post<ConciliacaoManualResponse>(
      `${this.baseUrl}/conciliar-manualmente`,
      request,
    );
  }

  formatarMoeda(valor: number | null | undefined): string {
    return (valor ?? 0).toLocaleString('pt-BR', {
      currency: 'BRL',
      style: 'currency',
    });
  }

  formatarData(data: string | null | undefined): string {
    if (!data) {
      return '-';
    }

    return new Date(`${data}T12:00:00`).toLocaleDateString('pt-BR');
  }

  private criarParams(
    filtros: Record<string, string | number | boolean | null | undefined>,
  ): HttpParams {
    let params = new HttpParams();

    for (const [chave, valor] of Object.entries(filtros)) {
      if (valor !== null && valor !== undefined && valor !== '') {
        params = params.set(chave, String(valor));
      }
    }

    return params;
  }
}
