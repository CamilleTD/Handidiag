import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ContentService } from './content.service';
import { I18nService } from './i18n.service';
import type { ContentPage } from './models';
import { SearchEntry, search } from './site-search';
import { TOOLS } from './tools.service';

interface Situation {
  label: string;
  difficulty: string;
  options: string[];
}
interface Myth {
  statement: string;
  answer: string;
}
interface Stage {
  title: string;
  focus: string;
  actions: string[];
}

/**
 * Index de recherche du site : pages, outils, questionnaires, pages « S'informer », ressources,
 * idées reçues et contacts. Construit dans le navigateur, dans la langue affichée.
 */
@Injectable({ providedIn: 'root' })
export class SiteIndexService {
  private readonly i18n = inject(I18nService);
  private readonly content = inject(ContentService);
  private readonly http = inject(HttpClient);
  /** Pages « S'informer » complètes, chargées à la première recherche. */
  private readonly infoPages = signal<ContentPage[]>([]);
  private loading = false;

  readonly entries = computed<SearchEntry[]>(() => {
    const i = this.i18n;
    const t = (key: string) => i.t(key);
    const list = (key: string) => i.list(key).join(' ');
    const data = this.content.content();
    const entries: SearchEntry[] = [];

    for (const q of data.questionnaires) {
      const label = t(`menu.q_${q.key}`);
      entries.push({
        kind: 'questionnaire',
        title: label.startsWith('menu.') ? i.text(q.title) : label,
        text: `${i.text(q.title)} ${i.text(q.description)} ${t(`menu.q_${q.key}_text`)}`,
        link: `/q/${q.key}/1`,
      });
    }

    const situations = (i.find('sim.situations') as Situation[] | undefined) ?? [];
    const myths = (i.find('myths.items') as Myth[] | undefined) ?? [];
    const stages = (i.find('stages.items') as Stage[] | undefined) ?? [];
    const toolText: Record<string, string> = {
      simulator: situations
        .map((s) => `${s.label} ${s.difficulty} ${s.options.join(' ')}`)
        .join(' '),
      passport: `${t('passport.lead')} ${list('passport.docs')} ${t('passport.docs_intro')}`,
      stages: stages.map((s) => `${s.title} ${s.focus} ${s.actions.join(' ')}`).join(' '),
      myths: myths.map((m) => m.statement).join(' '),
    };
    for (const tool of TOOLS)
      entries.push({
        kind: 'tool',
        title: t(`tools.${tool.key}`),
        text: `${t(`tools.${tool.key}_text`)} ${toolText[tool.key] ?? ''}`,
        link: tool.link,
      });
    for (const m of myths)
      entries.push({ kind: 'myth', title: m.statement, text: m.answer, link: '/vrai-ou-faux' });

    entries.push(
      {
        kind: 'page',
        title: t('menu.kit'),
        text: `${t('kit.intro')} ${i
          .steps('kit.guide')
          .map((s) => `${s.title} ${s.text}`)
          .join(' ')} ${list('kit.checklist')} ${list('kit.vigilance')}`,
        link: '/kit',
      },
      {
        kind: 'page',
        title: t('menu.r_efrei'),
        text: `${t('resources.efrei_intro')} ${list('resources.school')}`,
        link: '/resources',
        fragment: 'r-efrei',
      },
      {
        kind: 'page',
        title: t('menu.r_national'),
        text: `${t('resources.national_intro')} ${t('resources.assoc_intro')}`,
        link: '/resources',
        fragment: 'r-national',
      },
      {
        kind: 'page',
        title: t('menu.r_law'),
        text: t('resources.law_intro'),
        link: '/resources',
        fragment: 'r-law',
      },
      {
        kind: 'page',
        title: t('pages.settings'),
        text: `${t('ui.profile_dys')} ${t('ui.profile_adhd')} ${t('ui.profile_lowvision')} ${t('ui.theme')} ${t('ui.text_size')} ${t('ui.falc')}`,
        link: '/settings',
      },
    );

    for (const r of data.resources)
      entries.push({
        kind: 'resource',
        title: i.text(r.title),
        text: `${i.text(r.description)} ${i.text(r.reference)}`,
        link: r.section === 'official' ? '/kit' : '/resources',
        fragment:
          r.section === 'law' ? 'r-law' : r.section === 'official' ? undefined : 'r-national',
      });
    for (const c of data.school_contacts)
      entries.push({
        kind: 'contact',
        title: i.text(c.name),
        text: i.text(c.role),
        link: '/resources',
        fragment: 'r-efrei',
      });

    const full = new Map(this.infoPages().map((p) => [p.slug, p]));
    for (const p of data.pages) {
      const page = full.get(p.slug);
      const blocks = page
        ? page.blocks.map((b) => `${i.text(b.title)} ${'text' in b ? i.text(b.text) : ''}`)
        : [];
      entries.push({
        kind: 'info',
        title: i.text(p.title),
        text: `${page ? i.text(page.intro) : ''} ${blocks.join(' ')}`,
        link: `/info/${p.slug}`,
      });
    }
    return entries;
  });

  /** Charge le texte complet des pages « S'informer » (une seule fois). */
  async warmUp(): Promise<void> {
    if (this.loading) return;
    this.loading = true;
    const pages = await Promise.all(
      this.content
        .content()
        .pages.map((p) =>
          firstValueFrom(this.http.get<ContentPage>(`/api/pages/${p.slug}`)).catch(() => null),
        ),
    );
    this.infoPages.set(pages.filter((p): p is ContentPage => !!p));
  }

  search(query: string, limit = 8): SearchEntry[] {
    return search(this.entries(), query, limit);
  }
}
