import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { IaEstado, IaTesteResultado } from './ia-administracao';

@Injectable({ providedIn: 'root' })
export class IaAdministracaoService {
  private readonly http = inject(HttpClient);
  private ultimaConsulta = 0;

  consultarEstado(): Observable<IaEstado> {
    this.ultimaConsulta = Math.max(Date.now(), this.ultimaConsulta + 1);
    return this.http.get<IaEstado>('/api/ia/admin/status', {
      params: { consulta: String(this.ultimaConsulta) },
      headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
    });
  }

  testarConexao(): Observable<IaTesteResultado> {
    return this.http.post<IaTesteResultado>('/api/ia/admin/teste-comunicacao', null);
  }
}
