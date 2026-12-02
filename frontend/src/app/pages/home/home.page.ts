import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AnalyticsService } from '../../core/analytics.service';
import { ContentService } from '../../core/content.service';
import { I18nService } from '../../core/i18n.service';
import type { LocalizedText } from '../../core/models';
import { QuizService } from '../../core/quiz.service';
import { TOOLS } from '../../core/tools.service';
import { ReadPart } from '../../core/voice.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { MedalComponent } from '../../shared/medal/medal.component';
import { ReadButtonComponent } from '../../shared/read-button/read-button.component';

@Component({
  imports: [RouterLink, IconComponent, MedalComponent, ReadButtonComponent],
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  protected readonly i18n = inject(I18nService);
  protected readonly analytics = inject(AnalyticsService);
  protected readonly content = inject(ContentService);
  private readonly quiz = inject(QuizService);
  private readonly router = inject(Router);
  /** Les autres questionnaires publiés, proposés sous le questionnaire mis en avant. */
  protected readonly others = computed(() =>
    this.content.content().questionnaires.filter((q) => q.key !== this.content.featured()?.key),
  );

  /** Outils accessibles sans questionnaire (innovations 2, 3, 4 et 6). */
  protected readonly tools = TOOLS;

  /** Repliés sous « En savoir plus » : rien n'est affiché d'office. */
  protected readonly features = [
    { css: 'f-does', icon: 'compass', title: 'info.does_title', list: 'info.does' },
    { css: 'f-not', icon: 'ban', title: 'info.not_title', list: 'info.not' },
    { css: 'f-priv', icon: 'lock', title: 'info.privacy_title', list: 'info.privacy' },
    { css: 'f-eco', icon: 'leaf', title: 'info.eco_title', list: 'info.eco' },
  ];
  /** Icônes des trois repères rassurants (sans compte, sans diagnostic, rien d'enregistré). */
  protected readonly briefIcons = ['user', 'shield', 'lock'];

  /** Nom clair d'un questionnaire (menu), sinon son titre. */
  protected label(key: string, title: LocalizedText): string {
    const value = this.i18n.t(`menu.q_${key}`);
    return value === `menu.q_${key}` ? this.i18n.text(title) : value;
  }

  protected async start(key = this.content.featured()?.key): Promise<void> {
    if (!key || !(await this.quiz.open(key))) return;
    this.quiz.forgetAll();
    void this.router.navigate(['/q', key, 1]);
  }

  protected readonly readParts = (): ReadPart[] => {
    const t = (key: string) => this.i18n.t(key);
    const list = (key: string) => this.i18n.list(key).map((text) => ({ text, pause: 450 }));
    return [
      { text: t('info.title'), pause: 600 },
      { text: t('info.lead'), pause: 600 },
      { text: t('home.tools_title'), pause: 400 },
      ...TOOLS.map((tool) => ({
        text: `${t(`tools.${tool.key}_nav`)}. ${t(`tools_short.${tool.key}`)}`,
        pause: 450,
      })),
      { text: t('info.path_title'), pause: 400 },
      ...this.i18n.steps('info.path').map((s) => ({ text: `${s.title}. ${s.text}`, pause: 450 })),
      { text: t('info.what_title'), pause: 400 },
      { text: t('info.what'), pause: 600 },
      { text: t('info.calm_title'), pause: 400 },
      ...list('info.calm'),
      { text: t('info.pole_title'), pause: 400 },
      { text: t('info.pole_text'), pause: 600 },
      ...this.features.flatMap((f) => [{ text: t(f.title), pause: 400 }, ...list(f.list)]),
    ];
  };
}
