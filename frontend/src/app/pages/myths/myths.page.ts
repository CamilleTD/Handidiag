import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AnalyticsService } from '../../core/analytics.service';
import { I18nService } from '../../core/i18n.service';
import { ReadPart } from '../../core/voice.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { ReadButtonComponent } from '../../shared/read-button/read-button.component';

interface Myth {
  true: boolean;
  statement: string;
  answer: string;
}

/** Innovation 6 : déconstruire les idées reçues, accessible sans passer par le questionnaire. */
@Component({
  imports: [RouterLink, IconComponent, ReadButtonComponent],
  templateUrl: './myths.page.html',
  styleUrl: './myths.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MythsPage implements OnInit {
  protected readonly i18n = inject(I18nService);
  private readonly analytics = inject(AnalyticsService);

  protected readonly myths = computed(
    () => (this.i18n.find('myths.items') as Myth[] | undefined) ?? [],
  );
  protected readonly open = signal<ReadonlySet<number>>(new Set());
  protected readonly allOpen = computed(() => this.open().size === this.myths().length);

  ngOnInit(): void {
    this.analytics.send({ t: 'doc', doc: 'myths' });
  }

  protected toggle(index: number): void {
    this.open.update((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  protected toggleAll(): void {
    this.open.set(this.allOpen() ? new Set() : new Set(this.myths().map((_, i) => i)));
  }

  protected verdict(myth: Myth): string {
    return this.i18n.t(myth.true ? 'myths.true' : 'myths.false');
  }

  protected readonly readParts = (): ReadPart[] => [
    { text: this.i18n.t('myths.title'), pause: 500 },
    ...this.myths().map((m, i) => ({
      text: `${m.statement} ${this.verdict(m)} ${m.answer}`,
      element: document.getElementById(`myth-${i}`),
      pause: 600,
    })),
  ];
}
