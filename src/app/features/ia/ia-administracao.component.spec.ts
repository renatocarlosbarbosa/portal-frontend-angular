import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { authTokenInterceptor } from '../../core/auth/auth-token.interceptor';
import { IaAdministracaoComponent } from './ia-administracao.component';
import { IaEstado, IaTesteResultado } from './ia-administracao';

const configuracao: IaEstado = {
  habilitada: true, fornecedor: 'openai', modelo: 'gpt-6-luna', credencialConfigurada: true,
};
const resposta: IaTesteResultado = {
  tempoMs: 125,
  resposta: { modelo: 'gpt-6-luna', texto: 'OK', idRequisicao: 'req_simulada',
    consumo: { entrada: 20, saida: 2, cache: null } },
};

describe('Teste administrativo da IA pelo portal', () => {
  beforeEach(() => TestBed.configureTestingModule({
    imports: [IaAdministracaoComponent],
    providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([authTokenInterceptor])),
      provideHttpClientTesting(),
      { provide: AuthService, useValue: { token: () => 'jwt-simulado', logout: vi.fn() } },
    ],
  }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  function criar() {
    const fixture = TestBed.createComponent(IaAdministracaoComponent);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const botao = fixture.nativeElement.querySelector('.test-button') as HTMLButtonElement;
    return { fixture, http, botao };
  }

  it('consulta status com JWT sem fazer teste automaticamente', () => {
    const { fixture, http, botao } = criar();
    expect(botao.disabled).toBe(true);
    const req = http.expectOne(req => req.url === '/api/ia/admin/status');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.has('consulta')).toBe(true);
    expect(req.request.headers.get('Cache-Control')).toBe('no-cache');
    expect(req.request.headers.get('Pragma')).toBe('no-cache');
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-simulado');
    req.flush(configuracao);
    fixture.detectChanges();
    expect(botao.disabled).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('gpt-6-luna');
    http.expectNone(req => req.method === 'POST');
  });

  it.each([
    { ...configuracao, habilitada: false },
    { ...configuracao, credencialConfigurada: false },
  ])('nao permite testar se desabilitada ou sem credencial ($habilitada/$credencialConfigurada)', estado => {
    const { fixture, http, botao } = criar();
    http.expectOne(req => req.url === '/api/ia/admin/status').flush(estado);
    fixture.detectChanges();
    expect(botao.disabled).toBe(true);
    botao.click();
    http.expectNone(req => req.method === 'POST');
  });

  it('executa uma unica chamada por clique e mostra resposta, tempo e consumo', () => {
    const { fixture, http, botao } = criar();
    http.expectOne(req => req.url === '/api/ia/admin/status').flush(configuracao);
    fixture.detectChanges();
    botao.click();
    botao.click();
    fixture.detectChanges();
    expect(botao.disabled).toBe(true);
    expect(botao.textContent).toContain('Testando conexão');
    const req = http.expectOne('/api/ia/admin/teste-comunicacao');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-simulado');
    req.flush(resposta);
    fixture.detectChanges();
    expect(botao.disabled).toBe(false);
    expect(fixture.nativeElement.querySelector('.model-response').textContent).toBe('OK');
    const numeros = [...fixture.nativeElement.querySelectorAll('.metrics dd')]
      .map((el: Element) => el.textContent?.trim());
    expect(numeros).toEqual(['125 ms', '20', '2', 'Não informado']);
    http.expectNone(req => req.method === 'POST');
  });

  it('apresenta a mensagem de limite sem repetir uma chamada cobrada', () => {
    const { fixture, http, botao } = criar();
    http.expectOne(req => req.url === '/api/ia/admin/status').flush(configuracao);
    fixture.detectChanges();
    botao.click();
    http.expectOne('/api/ia/admin/teste-comunicacao').flush(
      { codigo: 'LIMITE_TESTES', mensagem: 'Limite diário de testes atingido.' },
      { status: 429, statusText: 'Too Many Requests' },
    );
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('Limite diário');
    expect(fixture.nativeElement.querySelector('.result-panel')).toBeNull();
    expect(botao.disabled).toBe(false);
    http.expectNone(req => req.method === 'POST');
  });

  it('permite atualizar o status apos falha e orienta quando o backend nao foi atualizado', () => {
    const { fixture, http, botao } = criar();
    http.expectOne(req => req.url === '/api/ia/admin/status').flush(null, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(botao.disabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('nesta versão do backend');
    (fixture.nativeElement.querySelector('.secondary-action') as HTMLButtonElement).click();
    http.expectOne(req => req.url === '/api/ia/admin/status').flush(configuracao);
    fixture.detectChanges();
    expect(botao.disabled).toBe(false);
  });

  it('atualizar status consulta novamente e mostra credencial ausente sem usar o resultado anterior', () => {
    const { fixture, http, botao } = criar();
    const primeira = http.expectOne(req => req.url === '/api/ia/admin/status');
    const chave = primeira.request.params.get('consulta');
    primeira.flush(configuracao);
    fixture.detectChanges();
    expect(botao.disabled).toBe(false);
    (fixture.nativeElement.querySelector('.secondary-action') as HTMLButtonElement).click();
    const segunda = http.expectOne(req => req.url === '/api/ia/admin/status');
    expect(segunda.request.params.get('consulta')).not.toBe(chave);
    segunda.flush({ ...configuracao, credencialConfigurada: false });
    fixture.detectChanges();
    expect(botao.disabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Configure a credencial no servidor');
    http.expectNone(req => req.method === 'POST');
  });

  it('apresenta acesso negado do servidor sem liberar o botao', () => {
    const { fixture, http, botao } = criar();
    http.expectOne(req => req.url === '/api/ia/admin/status').flush(null, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('exclusiva para administradores');
    expect(botao.disabled).toBe(true);
  });
});
