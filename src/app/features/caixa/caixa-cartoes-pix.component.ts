import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { CaixaFechamentoService } from './caixa-fechamento.service';
import { converterValorMonetario, formatarValorDecimal } from './caixa-valores';

@Component({
  selector: 'app-caixa-cartoes-pix',
  imports: [RouterLink],
  templateUrl: './caixa-cartoes-pix.component.html',
  styleUrl: './caixa-cartoes-pix.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CaixaCartoesPixComponent {
  private readonly router = inject(Router);
  protected readonly caixaFechamentoService = inject(CaixaFechamentoService);
  protected readonly totalMaquininhaEdicao = signal(this.formatarValorDecimal(
    this.caixaFechamentoService.recebimentosEletronicos().totalMaquininha,
  ));
  protected readonly pixEdicao = signal(this.formatarValorDecimal(
    this.caixaFechamentoService.recebimentosEletronicos().pix,
  ));
  protected readonly totalMaquininhaInvalido = computed(() => this.converterValor(this.totalMaquininhaEdicao()) === null);
  protected readonly pixInvalido = computed(() => this.converterValor(this.pixEdicao()) === null);
  protected readonly valoresInvalidos = computed(() => this.totalMaquininhaInvalido() || this.pixInvalido());

  protected atualizarRecebimentos(totalMaquininha: string, pix: string): void {
    this.totalMaquininhaEdicao.set(totalMaquininha);
    this.pixEdicao.set(pix);
    const totalConvertido = this.converterValor(totalMaquininha);
    const pixConvertido = this.converterValor(pix);
    if (totalConvertido === null || pixConvertido === null) {
      return;
    }
    this.caixaFechamentoService.atualizarRecebimentosEletronicos(
      totalConvertido,
      pixConvertido,
    );
  }

  protected formatarCampo(campo: 'totalMaquininha' | 'pix'): void {
    const edicao = campo === 'totalMaquininha' ? this.totalMaquininhaEdicao : this.pixEdicao;
    const valor = this.converterValor(edicao());
    if (valor !== null) {
      edicao.set(this.formatarValorDecimal(valor));
    }
  }

  protected selecionarValor(event: FocusEvent): void {
    (event.target as HTMLInputElement).select();
  }

  protected avancar(): void {
    if (this.valoresInvalidos()) {
      return;
    }
    this.router.navigateByUrl('/caixa/resumo');
  }

  protected formatarMoeda(valor: number): string {
    return this.caixaFechamentoService.formatarMoeda(valor);
  }

  private formatarValorDecimal(valor: number): string {
    return formatarValorDecimal(valor);
  }

  private converterValor(valor: string): number | null {
    return converterValorMonetario(valor);
  }
}
