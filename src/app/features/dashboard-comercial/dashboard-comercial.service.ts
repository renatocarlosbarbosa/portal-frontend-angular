import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { DashboardComercial, FiltrosDashboardComercial } from './dashboard-comercial';

@Injectable({
  providedIn: 'root',
})
export class DashboardComercialService {
  private readonly httpClient = inject(HttpClient);

  consultar(filtros: FiltrosDashboardComercial): Observable<DashboardComercial> {
    return this.httpClient.get<DashboardComercial>('/api/dashboard/comercial', {
      params: this.criarParams(filtros),
    });
  }

  formatarMoeda(valor: number | null | undefined): string {
    return (valor ?? 0).toLocaleString('pt-BR', {
      currency: 'BRL',
      style: 'currency',
    });
  }

  formatarNumero(valor: number | null | undefined, casas = 0): string {
    return (valor ?? 0).toLocaleString('pt-BR', {
      maximumFractionDigits: casas,
      minimumFractionDigits: casas,
    });
  }

  formatarPercentual(valor: number | null | undefined, casas = 1): string {
    return `${this.formatarNumero(valor, casas)}%`;
  }

  formatarDataHora(valor: string | null | undefined): string {
    if (!valor) {
      return '-';
    }

    return new Date(valor).toLocaleString('pt-BR');
  }

  private criarParams(filtros: FiltrosDashboardComercial): HttpParams {
    let params = new HttpParams();

    for (const [chave, valor] of Object.entries(filtros)) {
      if (valor !== null && valor !== undefined && valor !== '') {
        params = params.set(chave, String(valor));
      }
    }

    return params;
  }
}
