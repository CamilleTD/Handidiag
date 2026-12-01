import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AnalyticsService } from '../../core/analytics.service';
import { I18nService } from '../../core/i18n.service';
import { QuizService } from '../../core/quiz.service';
import { ToolsService } from '../../core/tools.service';
import { ReadPart } from '../../core/voice.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { ReadButtonComponent } from '../../shared/read-button/read-button.component';

/** Situation du simulateur (textes dans public/i18n, clé `sim.situations`). */
export interface SimSituation {
  key: string;
  group: 'academic' | 'daily';
  label: string;
  difficulty: string;
  options: string[];
  who: 'pole' | 'both';
}

/** Question du questionnaire « parcours » dont les réponses pré-remplissent le simulateur. */
export const SITUATION_QUESTION = 'p_situations';

/** Situations du simulateur à partir des réponses au questionnaire (même jeu de clés). */
export function situationsFromAnswers(
  answers: Record<string, string | string[]>,
  known: string[],
): string[] {
  const value = answers[SITUATION_QUESTION];
  const given = value === undefined ? [] : Array.isArray(value) ? value : [value];
  return given.filter((key) => known.includes(key));
}

/**
 * Innovation 2 : simulateur d'aménagements. La personne coche des situations, jamais une
 * pathologie, et découvre les pistes existantes à l'Efrei. Tout reste dans le navigateur.
 */
@Component({
  imports: [RouterLink, IconComponent, ReadButtonComponent],
  templateUrl: './simulator.page.html',
  styleUrl: './simulator.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SimulatorPage {
  protected readonly i18n = inject(I18nService);
  private readonly quiz = inject(QuizService);
  private readonly tools = inject(ToolsService);
  private readonly analytics = inject(AnalyticsService);
  private counted = false;

  protected readonly situations = computed(
    () => (this.i18n.find('sim.situations') as SimSituation[] | undefined) ?? [],
  );
  protected readonly groups = computed(() =>
    (['academic', 'daily'] as const).map((group) => ({
      key: group,
      items: this.situations().filter((s) => s.group === group),
    })),
  );
  private readonly fromQuiz = computed(() =>
    situationsFromAnswers(
      this.quiz.answers(),
      this.situations().map((s) => s.key),
    ),
  );
  /** Situations cochées : celles du simulateur, sinon celles du questionnaire. */
  protected readonly selected = computed(() => this.tools.situations() ?? this.fromQuiz());
  protected readonly prefilled = computed(
    () => this.tools.situations() === null && this.fromQuiz().length > 0,
  );
  protected readonly chosen = computed(() =>
    this.situations().filter((s) => this.selected().includes(s.key)),
  );

  protected toggle(key: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    const current = this.selected().filter((k) => k !== key);
    this.tools.situations.set(checked ? [...current, key] : current);
    if (!this.counted) {
      this.counted = true;
      this.analytics.send({ t: 'doc', doc: 'simulator' });
    }
  }

  protected clear(): void {
    this.tools.situations.set([]);
  }

  protected who(situation: SimSituation): string {
    return this.i18n.t(situation.who === 'both' ? 'sim.who_both' : 'sim.who_pole');
  }

  protected readonly readParts = (): ReadPart[] => {
    const t = (key: string) => this.i18n.t(key);
    const parts: ReadPart[] = [
      { text: t('sim.title'), pause: 500 },
      { text: t('sim.lead'), pause: 600 },
    ];
    if (!this.chosen().length) parts.push({ text: t('sim.results_empty'), pause: 400 });
    for (const s of this.chosen())
      parts.push({
        text: `${s.difficulty}. ${s.options.join(', ')}. ${this.who(s)}.`,
        element: document.getElementById(`sim-${s.key}`),
        pause: 500,
      });
    parts.push({ text: t('sim.disclaimer'), pause: 400 });
    return parts;
  };
}
