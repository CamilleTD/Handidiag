import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AnalyticsService } from '../../core/analytics.service';
import { I18nService } from '../../core/i18n.service';
import { QuizService } from '../../core/quiz.service';
import { ReadPart } from '../../core/voice.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { ReadButtonComponent } from '../../shared/read-button/read-button.component';

interface Stage {
  key: string;
  title: string;
  focus: string;
  actions: string[];
  links: ('simulator' | 'passport' | 'myths' | 'questionnaire' | 'kit' | 'resources')[];
}

const LINKS: Record<Stage['links'][number], string> = {
  simulator: '/simulateur',
  passport: '/fiche-rendez-vous',
  myths: '/vrai-ou-faux',
  questionnaire: '/quiz',
  kit: '/kit',
  resources: '/resources',
};

/**
 * Innovation 4 : orientation évolutive selon l'étape du parcours étudiant. Aucun suivi individuel :
 * l'étape vient seulement de la réponse donnée pendant la visite, si elle existe.
 */
@Component({
  imports: [RouterLink, IconComponent, ReadButtonComponent],
  templateUrl: './stages.page.html',
  styleUrl: './stages.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StagesPage implements OnInit {
  protected readonly i18n = inject(I18nService);
  private readonly quiz = inject(QuizService);
  private readonly analytics = inject(AnalyticsService);
  protected readonly links = LINKS;

  protected readonly stages = computed(
    () => (this.i18n.find('stages.items') as Stage[] | undefined) ?? [],
  );
  /** Étape indiquée dans le questionnaire pendant cette visite (sinon aucune). */
  protected readonly current = computed(() => {
    const value = this.quiz.answers()['p_stage'];
    return typeof value === 'string' ? value : null;
  });

  ngOnInit(): void {
    this.analytics.send({ t: 'doc', doc: 'stages' });
  }

  protected readonly readParts = (): ReadPart[] => [
    { text: this.i18n.t('stages.title'), pause: 500 },
    { text: this.i18n.t('stages.lead'), pause: 600 },
    ...this.stages().map((s) => ({
      text: `${s.title}. ${s.focus} ${s.actions.join('. ')}.`,
      element: document.getElementById(`stage-${s.key}`),
      pause: 550,
    })),
  ];
}
