import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ClassificacaoProduto } from './classificacao-produto';

@Injectable({ providedIn: 'root' })
export class ClassificacaoProdutoService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private cache?: { token: string | null; expira: number; dados: Observable<readonly ClassificacaoProduto[]> };

  listar(forcar = false): Observable<readonly ClassificacaoProduto[]> {
    const token = this.auth.token();
    if (forcar || !this.cache || this.cache.expira <= Date.now() || this.cache.token !== token) {
      this.cache = { token, expira: Date.now() + 5 * 60_000,
        dados: this.http.get<readonly ClassificacaoProduto[]>('/api/produtos/classificacoes')
          .pipe(shareReplay({ bufferSize: 1, refCount: false })) };
    }
    return this.cache.dados;
  }
}
