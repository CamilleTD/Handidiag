import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '../../core/i18n.service';
import { SiteIndexService } from '../../core/site-index.service';
import { Intent, SiteLink, matchIntent } from '../../core/site-search';
import { IconComponent } from '../icon/icon.component';

interface Message {
  from: 'you' | 'bot';
  text: string;
  links: SiteLink[];
  linksTitle?: string;
}

/**
 * Assistant d'orientation, sans intelligence artificielle : il reconnaît des mots-clés et renvoie
 * une réponse validée (le minimum à savoir) et des liens vers le site. La question tapée reste
 * dans l'onglet : elle n'est ni envoyée ni enregistrée.
 */
@Component({
  selector: 'app-assistant',
  imports: [RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './assistant.component.html',
  styleUrl: './assistant.component.scss',
  host: { '(keydown.escape)': 'close()' },
})
export class AssistantComponent {
  protected readonly i18n = inject(I18nService);
  private readonly index = inject(SiteIndexService);
  protected readonly open = signal(false);
  protected readonly messages = signal<Message[]>([]);
  protected readonly draft = signal('');
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');
  private readonly toggleBtn = viewChild.required<ElementRef<HTMLButtonElement>>('toggleRef');
  private readonly log = viewChild<ElementRef<HTMLElement>>('log');

  private readonly intents = computed(
    () => (this.i18n.find('assistant.intents') as Intent[] | undefined) ?? [],
  );

  protected toggle(): void {
    if (this.open()) {
      this.close();
      return;
    }
    this.open.set(true);
    void this.index.warmUp();
    setTimeout(() => this.field()?.nativeElement.focus());
  }

  protected close(): void {
    if (!this.open()) return;
    this.open.set(false);
    this.toggleBtn().nativeElement.focus();
  }

  protected ask(question: string): void {
    const text = question.trim();
    if (!text) return;
    this.messages.update((m) => [...m, { from: 'you', text, links: [] }, this.reply(text)]);
    this.draft.set('');
    setTimeout(() => {
      const log = this.log()?.nativeElement;
      if (log) log.scrollTop = log.scrollHeight;
    });
  }

  /** Réponse validée si la question est reconnue, sinon les pages du site qui en parlent. */
  private reply(question: string): Message {
    const t = (key: string) => this.i18n.t(key);
    const intent = matchIntent(this.intents(), question);
    if (intent)
      return {
        from: 'bot',
        text: intent.answer,
        links: intent.links,
        linksTitle: t('assistant.more'),
      };
    const found = this.index.search(question, 4);
    if (found.length)
      return {
        from: 'bot',
        text: t('assistant.found'),
        links: found.map((e) => ({ label: e.title, link: e.link, fragment: e.fragment })),
      };
    return {
      from: 'bot',
      text: t('assistant.fallback'),
      links: (this.i18n.find('assistant.fallback_links') as SiteLink[] | undefined) ?? [],
    };
  }
}
