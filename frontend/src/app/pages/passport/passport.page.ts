import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentService } from '../../core/content.service';
import { Block, DocumentService } from '../../core/document.service';
import { I18nService } from '../../core/i18n.service';
import { QuizService } from '../../core/quiz.service';
import { EMPTY_PASSPORT, Passport, ToolsService } from '../../core/tools.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { SimSituation, situationsFromAnswers } from '../simulator/simulator.page';

/** Lignes non vides d'un champ de saisie libre. */
export function lines(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

/**
 * Innovation 3 : fiche personnelle de préparation au rendez-vous. Pré-remplie à partir du
 * simulateur et du questionnaire, modifiable, exportée en PDF seulement si la personne le
 * demande. Ce n'est ni un certificat ni un dossier transmis : rien ne quitte le navigateur.
 */
@Component({
  imports: [RouterLink, IconComponent],
  templateUrl: './passport.page.html',
  styleUrl: './passport.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PassportPage {
  protected readonly i18n = inject(I18nService);
  private readonly content = inject(ContentService);
  private readonly quiz = inject(QuizService);
  private readonly tools = inject(ToolsService);
  private readonly docs = inject(DocumentService);

  protected readonly contacts = computed(() => this.content.content().school_contacts);
  /** Interlocuteur proposé par défaut : le premier qu'on peut joindre par e-mail (pôle handicap). */
  private readonly defaultContact = computed(
    () => (this.contacts().find((c) => c.email) ?? this.contacts()[0])?.key ?? '',
  );
  protected readonly sheet = computed(() => this.tools.passport() ?? this.draft());
  protected readonly contact = computed(
    () => this.contacts().find((c) => c.key === this.sheet().contact) ?? null,
  );
  protected readonly mailto = computed(() => {
    const email = this.contact()?.email;
    if (!email) return null;
    return `mailto:${email}?subject=${encodeURIComponent(this.i18n.t('passport.mail_subject'))}`;
  });

  /** Première version de la fiche, d'après le simulateur et le questionnaire. */
  private draft(): Passport {
    const all = (this.i18n.find('sim.situations') as SimSituation[] | undefined) ?? [];
    const keys =
      this.tools.situations() ??
      situationsFromAnswers(
        this.quiz.answers(),
        all.map((s) => s.key),
      );
    const chosen = all.filter((s) => keys.includes(s.key));
    const options = [...new Set(chosen.flatMap((s) => s.options))];
    const stage = this.quiz.answers()['p_stage'];
    const stageQuestion =
      typeof stage === 'string' ? this.i18n.t(`passport.stage_questions.${stage}`) : '';
    const questions = [
      ...this.i18n.list('passport.default_questions'),
      ...(stageQuestion && !stageQuestion.startsWith('passport.') ? [stageQuestion] : []),
    ];
    return {
      ...EMPTY_PASSPORT,
      situations: chosen.map((s) => s.difficulty).join('\n'),
      solutions: options.join('\n'),
      questions: questions.join('\n'),
      contact: this.defaultContact(),
    };
  }

  /** Hauteur d'une zone de texte : au moins 4 lignes, une de plus que son contenu. */
  protected rows(text: string): number {
    return Math.max(4, text.split('\n').length + 1);
  }

  protected edit(field: keyof Passport, event: Event): void {
    const value = (event.target as HTMLTextAreaElement | HTMLSelectElement).value;
    this.tools.passport.set({ ...this.sheet(), [field]: value });
  }

  protected clear(): void {
    this.tools.passport.set({ ...EMPTY_PASSPORT, contact: this.defaultContact() });
  }

  protected async pdf(): Promise<void> {
    const t = (key: string) => this.i18n.t(key);
    const sheet = this.sheet();
    const section = (title: string, text: string, type: 'bullet' | 'check'): Block[] => {
      const items = lines(text);
      return items.length
        ? [{ type: 'h2', text: title }, ...items.map((item): Block => ({ type, text: item }))]
        : [];
    };
    const contact = this.contact();
    const blocks: Block[] = [
      { type: 'title', text: t('passport.title') },
      { type: 'p', text: t('passport.subtitle') },
      { type: 'notice', text: t('passport.not_official') },
      ...section(t('passport.situations'), sheet.situations, 'bullet'),
      ...section(t('passport.solutions'), sheet.solutions, 'bullet'),
      ...section(t('passport.questions'), sheet.questions, 'check'),
      { type: 'h2', text: t('passport.contact') },
      contact
        ? {
            type: 'p',
            text: this.i18n.text(contact.name) + (contact.email ? ` (${contact.email})` : ''),
          }
        : { type: 'p', text: t('passport.contact_other') },
      { type: 'h2', text: t('passport.docs_title') },
      { type: 'p', text: t('passport.docs_intro') },
      ...this.i18n.list('passport.docs').map((text): Block => ({ type: 'bullet', text })),
      { type: 'small', text: t('passport.docs_source') },
      { type: 'small', text: t('passport.pdf_note') },
    ];
    await this.docs.blocksPdf(blocks, 'handidiag-fiche-rendez-vous.pdf', 'passport_pdf');
  }
}
