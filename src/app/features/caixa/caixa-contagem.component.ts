import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { catchError, finalize, of } from 'rxjs';

import { CaixaConfiguracaoService } from './caixa-configuracao.service';
import { CaixaFechamentoService } from './caixa-fechamento.service';
import { converterValorMonetario, formatarValorDecimal } from './caixa-valores';

@Component({
  selector: 'app-caixa-contagem',
  imports: [RouterLink],
  templateUrl: './caixa-contagem.component.html',
  styleUrl: './caixa-contagem.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CaixaContagemComponent {
  private readonly caixaConfiguracaoService = inject(CaixaConfiguracaoService);
  private readonly router = inject(Router);
  protected readonly caixaFechamentoService = inject(CaixaFechamentoService);

  protected readonly carregando = signal(true);
  protected readonly erro = signal<string | null>(null);
  protected readonly suprimentoEdicao = signal(formatarValorDecimal(this.caixaFechamentoService.suprimento()));
  protected readonly suprimentoInvalido = computed(() => converterValorMonetario(this.suprimentoEdicao()) === null);

  protected atualizarSuprimento(valor: string): void {
    this.suprimentoEdicao.set(valor);
    const convertido = converterValorMonetario(valor);
    if (convertido !== null) {
      this.caixaFechamentoService.atualizarSuprimento(convertido);
    }
  }

  protected selecionarSuprimento(event: FocusEvent): void {
    (event.target as HTMLInputElement).select();
  }

  protected formatarSuprimento(): void {
    if (!this.suprimentoInvalido()) {
      this.suprimentoEdicao.set(formatarValorDecimal(this.caixaFechamentoService.suprimento()));
    }
  }

  constructor() {
    this.carregarConfiguracao();
  }

  protected atualizarQuantidade(codigo: string, valor: string): void {
    this.caixaFechamentoService.atualizarQuantidade(codigo, Number(valor));
  }

  protected limparQuantidadeAoFocar(event: FocusEvent): void {
    (event.target as HTMLInputElement).value = '';
  }

  protected restaurarQuantidadeSeVazia(codigo: string, event: FocusEvent): void {
    const input = event.target as HTMLInputElement;
    if (input.value === '') {
      const item = this.caixaFechamentoService.itensContagem().find((item) => item.denominacaoCodigo === codigo);
      input.value = String(item?.quantidade ?? 0);
    }
  }

  protected limpar(): void {
    if (confirm('Deseja limpar a contagem do fechamento de caixa?')) {
      this.caixaFechamentoService.limpar();
      this.suprimentoEdicao.set(formatarValorDecimal(0));
    }
  }

  protected avancar(): void {
    if (this.suprimentoInvalido()) {
      return;
    }
    this.router.navigateByUrl('/caixa/cartoes-pix');
  }

  protected formatarMoeda(valor: number): string {
    return this.caixaFechamentoService.formatarMoeda(valor);
  }

  private carregarConfiguracao(): void {
    this.carregando.set(true);
    this.erro.set(null);

    this.caixaConfiguracaoService
      .buscarConfiguracao()
      .pipe(
        catchError(() => {
          this.erro.set('Nao foi possivel carregar a configuracao do caixa.');
          return of(null);
        }),
        finalize(() => this.carregando.set(false)),
      )
      .subscribe((configuracao) => {
        if (configuracao) {
          this.caixaFechamentoService.aplicarConfiguracao(configuracao);
        }
      });
  }
}
