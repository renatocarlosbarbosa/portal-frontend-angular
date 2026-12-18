import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { PageHelpComponent } from '../../shared/page-help/page-help.component';
import { IaEstado, IaTesteResultado } from './ia-administracao';
import { IaAdministracaoService } from './ia-administracao.service';

@Component({
  selector: 'app-ia-administracao',
  standalone: true,
  imports: [PageHelpComponent],
  templateUrl: './ia-administracao.component.html',
  styleUrl: './ia-administracao.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IaAdministracaoComponent {
  private readonly service = inject(IaAdministracaoService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly estado = signal<IaEstado | null>(null);
  protected readonly resultado = signal<IaTesteResultado | null>(null);
  protected readonly carregando = signal(false);
  protected readonly testando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly podeTestar = computed(() => !this.carregando() && !this.testando()
    && this.estado()?.habilitada === true && this.estado()?.credencialConfigurada === true);

  constructor() {
    this.carregarEstado();
  }

  protected carregarEstado(): void {
    if (this.carregando() || this.testando()) return;
    this.carregando.set(true);
    this.erro.set(null);
    this.estado.set(null);
    this.service.consultarEstado().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.carregando.set(false)),
    ).subscribe({
      next: estado => this.estado.set(estado),
      error: erro => this.erro.set(this.mensagemErro(erro)),
    });
  }

  protected testar(): void {
    if (!this.podeTestar()) return;
    this.testando.set(true);
    this.erro.set(null);
    this.resultado.set(null);
    this.service.testarConexao().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.testando.set(false)),
    ).subscribe({
      next: resultado => this.resultado.set(resultado),
      error: erro => this.erro.set(this.mensagemErro(erro)),
    });
  }

  protected formatarNumero(valor: number | null): string {
    return valor === null ? 'Não informado' : valor.toLocaleString('pt-BR');
  }

  private mensagemErro(erro: unknown): string {
    if (erro instanceof HttpErrorResponse) {
      if (erro.status === 401) return 'Sua sessão expirou. Entre novamente no portal.';
      if (erro.status === 403) return 'Esta funcionalidade é exclusiva para administradores.';
      if (erro.status === 404) return 'O teste de IA ainda não está disponível nesta versão do backend.';
      if (erro.status === 0) return 'Não foi possível conectar ao servidor. Tente novamente.';
      if (typeof erro.error?.mensagem === 'string') return erro.error.mensagem;
    }
    return 'Não foi possível concluir a operação com a IA. Tente novamente.';
  }
}
