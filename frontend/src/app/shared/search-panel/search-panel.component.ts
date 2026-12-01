import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '../../core/i18n.service';
import { SiteIndexService } from '../../core/site-index.service';
import { terms } from '../../core/site-search';

/** Barre de recherche du site (ouverte depuis l'en-tête). Rien n'est envoyé : tout est local. */
@Component({
  selector: 'app-search-panel',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './search-panel.component.html',
  styleUrl: './search-panel.component.scss',
  host: { '(keydown.escape)': 'closed.emit()' },
})
export class SearchPanelComponent {
  protected readonly i18n = inject(I18nService);
  private readonly index = inject(SiteIndexService);
  readonly closed = output<void>();
  protected readonly query = signal('');
  private readonly input = viewChild.required<ElementRef<HTMLInputElement>>('field');

  protected readonly ready = computed(() => terms(this.query()).length > 0);
  protected readonly results = computed(() => this.index.search(this.query()));

  constructor() {
    void this.index.warmUp();
    afterNextRender(() => this.input().nativeElement.focus());
  }
}
