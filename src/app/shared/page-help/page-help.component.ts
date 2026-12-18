import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

@Component({
  selector: 'app-page-help',
  templateUrl: './page-help.component.html',
  styleUrl: './page-help.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageHelpComponent {
  readonly texto = input.required<string>();
  readonly ajudaId = input.required<string>();
  protected readonly dispensada = signal(false);
}
