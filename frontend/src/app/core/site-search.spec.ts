import { describe, expect, it } from 'vitest';
import fr from '../../../public/i18n/fr.json';
import en from '../../../public/i18n/en.json';
import { Intent, SearchEntry, has, matchIntent, normalize, search, terms } from './site-search';

const intentsFr = fr.assistant.intents as Intent[];
const intentsEn = en.assistant.intents as Intent[];

describe('normalize et terms', () => {
  it('retire accents, majuscules et ponctuation', () => {
    expect(normalize('Pôle  Handicap, Tiers-Temps !')).toBe('pole handicap tiers temps');
  });
  it('ignore les petits mots', () => {
    expect(terms("C'est quoi la RQTH ?")).toEqual(['rqth']);
  });
  it('reconnaît un mot en début de mot seulement', () => {
    expect(has('mes examens', 'examen')).toBe(true);
    expect(has('un avantage', 'stage')).toBe(false);
  });
});

describe('search', () => {
  const entries: SearchEntry[] = [
    {
      kind: 'tool',
      title: 'Trouver des aides',
      text: 'examens concentration fatigue',
      link: '/simulateur',
    },
    { kind: 'info', title: 'La RQTH', text: 'reconnaissance travailleur', link: '/info/rqth' },
    { kind: 'page', title: 'Kit documentaire', text: 'formulaire MDPH RQTH', link: '/kit' },
  ];
  it('classe le titre avant le texte', () => {
    expect(search(entries, 'rqth').map((e) => e.link)).toEqual(['/info/rqth', '/kit']);
  });
  it('garde les résultats qui contiennent le plus de mots', () => {
    expect(search(entries, 'formulaire rqth').map((e) => e.link)).toEqual(['/kit']);
  });
  it('ne renvoie rien sans mot utile', () => {
    expect(search(entries, 'le la')).toEqual([]);
  });
});

describe('assistant', () => {
  it.each([
    ['Comment avoir un tiers-temps aux partiels ?', 'exams'],
    ["C'est quoi la RQTH ?", 'rqth'],
    ['Je voudrais contacter le pôle handicap', 'pole'],
    ['Dois-je le dire à mon employeur ?', 'employer'],
    ['Je ne sais pas par où commencer', 'start'],
    ['Mes données sont-elles enregistrées ?', 'privacy'],
  ])('« %s » → %s', (question, id) => {
    expect(matchIntent(intentsFr, question)?.id).toBe(id);
  });

  it('la détresse passe avant tout le reste', () => {
    expect(matchIntent(intentsFr, "Je vais mal, j'ai envie d'en finir avec mes examens")?.id).toBe(
      'distress',
    );
  });

  it('comprend aussi les questions en anglais', () => {
    expect(matchIntent(intentsEn, 'How do I get extra time in exams?')?.id).toBe('exams');
  });

  it('les suggestions affichées ont toutes une réponse', () => {
    for (const s of fr.assistant.suggestions) expect(matchIntent(intentsFr, s), s).not.toBeNull();
    for (const s of en.assistant.suggestions) expect(matchIntent(intentsEn, s), s).not.toBeNull();
  });

  it('ne reconnaît rien sur une question hors sujet', () => {
    expect(matchIntent(intentsFr, 'Quelle est la recette des crêpes ?')).toBeNull();
  });
});
