import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AppState } from './core/app-state.service';
import { ContentService } from './core/content.service';
import { I18nService } from './core/i18n.service';
import { PreferencesService } from './core/preferences.service';
import { TOOLS } from './core/tools.service';
import { VoiceService } from './core/voice.service';
import { AssistantComponent } from './shared/assistant/assistant.component';
import { IconComponent } from './shared/icon/icon.component';
import { SearchPanelComponent } from './shared/search-panel/search-panel.component';

interface MenuItem {
  label: string;
  text?: string;
  link: string;
  fragment?: string;
  icon: string;
}
interface Menu {
  key: string;
  label: string;
  groups: { title: string; items: MenuItem[] }[];
}

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    IconComponent,
    SearchPanelComponent,
    AssistantComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:pointermove)': 'moveRuler($event.clientY)',
    '(document:touchmove)': 'moveRuler($event.touches[0]?.clientY)',
    '(document:focusin)': 'followFocus($event.target)',
    '(document:click)': 'closeMenus($event.target)',
    '(document:keydown.escape)': 'escapeMenus()',
    '(window:scroll)': 'onScroll()',
    '(window:beforeprint)': 'openFolds()',
  },
})
export class App {
  protected readonly state = inject(AppState);
  protected readonly i18n = inject(I18nService);
  protected readonly prefs = inject(PreferencesService);
  private readonly voice = inject(VoiceService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  protected readonly rulerTop = signal(0);
  protected readonly inAdmin = signal(false);
  private readonly content = inject(ContentService);
  /** Menu déroulant ouvert (« tools », « resources ») ou aucun. */
  protected readonly openMenu = signal<string | null>(null);
  protected readonly searchOpen = signal(false);
  protected readonly showTop = signal(false);
  private readonly url = signal('/');

  /** Menus « Outils » (questionnaires et outils) et « Ressources » (kit, comprendre, contacts). */
  protected readonly menus = computed<Menu[]>(() => {
    const t = (key: string) => this.i18n.t(key);
    const data = this.content.content();
    const label = (key: string, fallback: string) => {
      const value = t(key);
      return value === key ? fallback : value;
    };
    return [
      {
        key: 'tools',
        label: t('menu.tools'),
        groups: [
          {
            title: t('menu.questionnaires'),
            // Le questionnaire mis en avant d'abord (« Faire le point »)
            items: [...data.questionnaires]
              .sort((a, b) => Number(b.featured) - Number(a.featured))
              .map((q) => ({
                label: label(`menu.q_${q.key}`, this.i18n.text(q.title)),
                text: label(`menu.q_${q.key}_text`, this.i18n.text(q.description)),
                link: `/q/${q.key}/1`,
                icon: 'compass',
              })),
          },
          {
            title: t('menu.tools_group'),
            items: TOOLS.map((tool) => ({
              label: t(`tools.${tool.key}_nav`),
              text: t(`tools.${tool.key}_text`),
              link: tool.link,
              icon: tool.icon,
            })),
          },
        ],
      },
      {
        key: 'resources',
        label: t('menu.resources'),
        groups: [
          {
            title: t('menu.kit_group'),
            items: [{ label: t('menu.kit'), text: t('menu.kit_text'), link: '/kit', icon: 'doc' }],
          },
          {
            title: t('menu.info_group'),
            items: data.pages.map((p) => ({
              label: this.i18n.text(p.title),
              link: `/info/${p.slug}`,
              icon: 'book',
            })),
          },
          {
            title: t('menu.contacts_group'),
            items: [
              { label: t('menu.r_efrei'), link: '/resources', fragment: 'r-efrei', icon: 'user' },
              {
                label: t('menu.r_national'),
                link: '/resources',
                fragment: 'r-national',
                icon: 'building',
              },
              { label: t('menu.r_law'), link: '/resources', fragment: 'r-law', icon: 'shield' },
            ],
          },
        ],
      },
    ];
  });

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((event) => {
        this.voice.stop();
        this.inAdmin.set(event.urlAfterRedirects.startsWith('/admin'));
        this.openMenu.set(null);
        this.searchOpen.set(false);
        this.url.set(event.urlAfterRedirects);
        const fragment = this.router.parseUrl(event.urlAfterRedirects).fragment;
        if (fragment) {
          // Lien vers une partie de page (ex. Ressources › Ce que dit la loi)
          setTimeout(() => {
            const target = this.document.getElementById(fragment);
            if (!target) return;
            // Section repliée : on l'ouvre
            target.closest('details')?.setAttribute('open', '');
            target.tabIndex = -1;
            target.scrollIntoView();
            target.focus({ preventScroll: true });
          }, 50);
          return;
        }
        // Chaque changement d'écran place le focus sur le titre principal (lecteurs d'écran, clavier)
        requestAnimationFrame(() => {
          const heading = this.document.querySelector<HTMLElement>('main h1');
          if (!heading) return;
          heading.tabIndex = -1;
          heading.focus();
          window.scrollTo(0, 0);
        });
      });
  }

  /** Le menu contient-il la page affichée ? */
  protected menuActive(menu: Menu): boolean {
    const path = this.url().split(/[?#]/)[0];
    return menu.groups.some((g) =>
      g.items.some((i) => path === i.link || path.startsWith(`${i.link}/`)),
    );
  }

  protected toggleMenu(key: string): void {
    this.openMenu.set(this.openMenu() === key ? null : key);
  }

  /** Ferme les menus quand on clique ailleurs. */
  protected closeMenus(target: EventTarget | null): void {
    if (target instanceof Element && target.closest('.nav-menu')) return;
    this.openMenu.set(null);
  }

  /** Échap ferme le menu ouvert et rend le focus à son bouton. */
  protected escapeMenus(): void {
    const key = this.openMenu();
    if (!key) return;
    this.openMenu.set(null);
    this.document.querySelector<HTMLElement>(`[aria-controls="menu-${key}"]`)?.focus();
  }

  protected closeSearch(): void {
    this.searchOpen.set(false);
    this.document.querySelector<HTMLElement>('.search-toggle')?.focus();
  }

  /** À l'impression, les sections repliées sont ouvertes pour que rien ne manque. */
  protected openFolds(): void {
    this.document.querySelectorAll('details.fold').forEach((d) => d.setAttribute('open', ''));
  }

  protected onScroll(): void {
    this.showTop.set(window.scrollY > 400);
  }

  /** Revient en haut et place le focus sur le titre de la page. */
  protected toTop(): void {
    window.scrollTo({ top: 0 });
    const heading = this.document.querySelector<HTMLElement>('main h1');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }

  protected toggleLang(): void {
    this.voice.stop();
    void this.i18n.setLang(this.i18n.lang() === 'fr' ? 'en' : 'fr');
  }

  protected moveRuler(y: number | undefined): void {
    if (!this.prefs.value().ruler || y === undefined) return;
    const height = 70;
    this.rulerTop.set(Math.max(0, Math.min(window.innerHeight - height, y - height / 2)));
  }

  protected followFocus(target: EventTarget | null): void {
    if (!(target instanceof Element)) return;
    const box = target.getBoundingClientRect();
    this.moveRuler(box.top + box.height / 2);
  }
}
