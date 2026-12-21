import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { ClassificacaoProdutoService } from './classificacao-produto.service';

describe('Cache da classificação de produtos', () => {
  const token = signal('sessao-a');
  let service: ClassificacaoProdutoService;
  let http: HttpTestingController;

  beforeEach(() => {
    token.set('sessao-a');
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(),
      { provide: AuthService, useValue: { token } }] });
    service = TestBed.inject(ClassificacaoProdutoService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('compartilha uma consulta entre telas, sem novas requisições ao navegar na árvore', () => {
    let respostas = 0;
    service.listar().subscribe(() => respostas++);
    service.listar().subscribe(() => respostas++);
    http.expectOne('/api/produtos/classificacoes').flush([]);
    service.listar().subscribe(() => respostas++);
    http.expectNone('/api/produtos/classificacoes');
    expect(respostas).toBe(3);
  });

  it('refaz consulta após erro e troca de sessão', () => {
    service.listar().subscribe({ error: () => undefined });
    http.expectOne('/api/produtos/classificacoes').flush({}, { status: 500, statusText: 'Erro' });
    service.listar().subscribe();
    http.expectOne('/api/produtos/classificacoes').flush([]);
    token.set('sessao-b');
    service.listar().subscribe();
    http.expectOne('/api/produtos/classificacoes').flush([]);
  });
});
