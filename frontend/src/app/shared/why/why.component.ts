import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { I18nService } from '../../core/i18n.service';
import type { Because } from '../../core/restitution.service';

/**
 * Innovation 5 : « Pourquoi cette suggestion ? ». Affiche la ou les règles qui ont produit une
 * piste : identifiant, justification, source officielle et date de validation.
 */
@Component({
  selector: 'app-why',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './why.component.html',
  styleUrl: './why.component.scss',
})
export class WhyComponent {
  protected readonly i18n = inject(I18nService);
  readonly because = input.required<Because[]>();

  protected date(iso: string): string {
    const [y, m, d] = iso.split('-').map(Number);
    return new Intl.DateTimeFormat(this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-GB', {
      dateStyle: 'long',
    }).format(new Date(y, m - 1, d));
  }
}
