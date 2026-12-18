import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { AppLayoutComponent } from '../../layouts/app-layout/app-layout.component';
import { adminGuard } from './admin.guard';
import { AuthService } from './auth.service';

const storageKey = 'portal_a2r2_token';
function token(groups: unknown): string {
  const payload = btoa(JSON.stringify({ groups })).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `cabecalho.${payload}.assinatura-simulada`;
}

describe('Navegacao administrativa da IA', () => {
  beforeEach(() => {
    localStorage.removeItem(storageKey);
    TestBed.configureTestingModule({ imports: [AppLayoutComponent], providers: [provideHttpClient(), provideRouter([])] });
  });
  afterEach(() => localStorage.removeItem(storageKey));

  function validar() {
    return TestBed.runInInjectionContext(() => adminGuard({} as ActivatedRouteSnapshot,
      { url: '/ia/administracao' } as RouterStateSnapshot));
  }

  it('reconhece ADMIN no token salvo depois de atualizar a pagina', () => {
    localStorage.setItem(storageKey, token(['ADMIN']));
    expect(TestBed.inject(AuthService).user()).toBeNull();
    expect(validar()).toBe(true);
  });

  it.each(['GERENTE', 'VENDAS'])('restringe acesso direto para %s', perfil => {
    localStorage.setItem(storageKey, token([perfil]));
    const resultado = validar() as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(resultado)).toBe('/dashboard');
  });

  it('redireciona para login sem token e preserva o destino', () => {
    const resultado = validar() as UrlTree;
    expect(resultado.queryParams['redirectTo']).toBe('/ia/administracao');
    expect(TestBed.inject(Router).serializeUrl(resultado)).toContain('/login');
  });

  it.each(['token-invalido', token('ADMIN'), 'cabecalho.@@@.assinatura'])('nao assume permissao a partir de token malformado: %s', valor => {
    localStorage.setItem(storageKey, valor);
    const resultado = validar() as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(resultado)).toBe('/dashboard');
  });

  it('exibe o menu para ADMIN e remove apos encerrar a sessao', () => {
    localStorage.setItem(storageKey, token(['ADMIN']));
    const fixture = TestBed.createComponent(AppLayoutComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('a[href="/ia/administracao"]')).not.toBeNull();
    TestBed.inject(AuthService).logout();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('a[href="/ia/administracao"]')).toBeNull();
  });
});
