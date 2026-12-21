import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';
import { ACESSIBILIDADE_ARVORE_CLASSIFICACAO } from './shared/filtro-classificacao-produto/acessibilidade-arvore-classificacao';

import { authTokenInterceptor } from './core/auth/auth-token.interceptor';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([authTokenInterceptor])),
    providePrimeNG({ pt: ACESSIBILIDADE_ARVORE_CLASSIFICACAO, theme: {
      preset: definePreset(Aura, { semantic: { primary: {
        50: '{blue.50}', 100: '{blue.100}', 200: '{blue.200}', 300: '{blue.300}',
        400: '{blue.400}', 500: '#0071e3', 600: '#005bbf', 700: '{blue.700}',
        800: '{blue.800}', 900: '{blue.900}', 950: '{blue.950}',
      } } }),
      options: { darkModeSelector: '.portal-dark' },
    } }),
    provideRouter(routes)
  ]
};
