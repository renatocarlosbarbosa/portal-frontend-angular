import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TableModule } from 'primeng/table';
import { DestaqueWarRoom } from './war-room';
import { formatarMoedaWarRoom, formatarNumeroWarRoom } from './war-room-formatacao';

@Component({
  selector: 'app-war-room-destaques',
  imports: [TableModule],
  templateUrl: './war-room-destaques.component.html',
  styleUrl: './war-room-destaques.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WarRoomDestaquesComponent {
  readonly titulo = input.required<string>();
  readonly itens = input<readonly DestaqueWarRoom[]>([]);
  readonly compacto = input(false);
  readonly detalhe = output<DestaqueWarRoom>();
  protected readonly linhas = computed(() => this.itens().slice());
  protected numero(valor: number | null): string { return valor === null ? 'N/A' : formatarNumeroWarRoom(valor, 2); }
  protected moeda(valor: number | null): string { return valor === null ? 'N/A' : formatarMoedaWarRoom(valor); }
  protected percentual(valor: number | null): string { return valor === null ? 'N/A' : `${formatarNumeroWarRoom(valor, 1)}%`; }
  protected pontosPercentuais(valor: number | null): string { return valor === null ? 'N/A' : `${formatarNumeroWarRoom(valor, 1)} p.p.`; }
}
