/**
 * Recherche sur le site et assistant (fonctions pures, testées dans site-search.spec.ts).
 * Tout est calculé dans le navigateur : la question tapée n'est jamais envoyée.
 */

export type EntryKind =
  'tool' | 'questionnaire' | 'page' | 'info' | 'resource' | 'myth' | 'contact';

/** Élément de l'index de recherche. */
export interface SearchEntry {
  kind: EntryKind;
  title: string;
  text: string;
  link: string;
  fragment?: string;
}

export interface SiteLink {
  label: string;
  link: string;
  fragment?: string;
}

/** Réponse validée de l'assistant (textes dans public/i18n, clé `assistant.intents`). */
export interface Intent {
  id: string;
  /** Plus la priorité est haute, plus l'intention l'emporte à égalité de mots reconnus. */
  priority: number;
  keywords: string[];
  answer: string;
  links: SiteLink[];
}

/** Mots trop fréquents pour aider à trouver (français et anglais). */
const STOP = new Set(
  (
    'le la les un une des de du d l a au aux et ou en est sont pour par sur dans avec sans ce ces cette ' +
    'je j me m mon ma mes tu te ton ta tes il elle on nous vous ils elles qui que quoi comment quand ' +
    'pas ne plus est c ai as avoir etre faire peux peut dois doit the an of to in for on with is are ' +
    'my i do how what can'
  ).split(' '),
);

/** Minuscules, sans accents ni ponctuation, espaces simples. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Mots utiles d'une question. */
export function terms(query: string): string[] {
  return normalize(query)
    .split(' ')
    .filter((t) => t.length >= 2 && !STOP.has(t));
}

/** Le texte (normalisé) contient-il ce mot ou cette expression en début de mot ? */
export function has(text: string, phrase: string): boolean {
  const needle = normalize(phrase);
  if (!needle) return false;
  return ` ${text}`.includes(` ${needle}`);
}

/** Résultats classés : titre (3 points par mot), texte (1 point), en gardant ceux qui citent le plus de mots. */
export function search(entries: SearchEntry[], query: string, limit = 8): SearchEntry[] {
  const words = terms(query);
  if (!words.length) return [];
  const scored = entries
    .map((entry) => {
      const title = normalize(entry.title);
      const text = normalize(entry.text);
      let score = 0;
      let found = 0;
      for (const word of words) {
        const inTitle = has(title, word);
        const inText = has(text, word);
        if (inTitle || inText) found++;
        score += (inTitle ? 3 : 0) + (inText ? 1 : 0);
      }
      return { entry, score, found };
    })
    .filter((s) => s.found > 0);
  const best = Math.max(0, ...scored.map((s) => s.found));
  return scored
    .filter((s) => s.found === best)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.entry);
}

/** Intention reconnue dans une question (null : aucune). */
export function matchIntent(intents: Intent[], question: string): Intent | null {
  const text = normalize(question);
  let best: { intent: Intent; hits: number } | null = null;
  for (const intent of intents) {
    const hits = intent.keywords.filter((k) => has(text, k)).length;
    if (!hits) continue;
    // Une intention prioritaire (ex. détresse) l'emporte toujours
    const rank = hits + intent.priority * 100;
    const current = best ? best.hits + best.intent.priority * 100 : -1;
    if (rank > current) best = { intent, hits };
  }
  return best?.intent ?? null;
}
