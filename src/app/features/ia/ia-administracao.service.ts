import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { IaEstado, IaTesteResultado } from './ia-administracao';

@Injectable({ providedIn: 'root' })
export class IaAdministracaoService {
  private readonly http = inject(HttpClient);

  consultarEstado(): Observable<IaEstado> {
    return this.http.get<IaEstado>('/api/ia/admin/status');
  }

  testarConexao(): Observable<IaTesteResultado> {
    return this.http.post<IaTesteResultado>('/api/ia/admin/teste-comunicacao', null);
  }
}
