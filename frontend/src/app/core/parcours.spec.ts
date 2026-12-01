/**
 * Tests de non-régression du questionnaire adaptatif « parcours » (contenu de départ), évalué par
 * le vrai moteur du navigateur. Ils vérifient les orientations attendues pour des cas types.
 */
import { describe, expect, it } from 'vitest';
import content from '../../../../backend/seed/content.json';
import { Answers, evaluate, visibleQuestions } from './engine';
import type { Outcome, QuestionnaireQuestion, QuestionnaireSnapshot, Rule } from './models';

type Seed = typeof content;
const seed = content as unknown as Seed & {
  questions: QuestionnaireQuestion[];
  rules: (Omit<Rule, 'points' | 'override'> & { key: string })[];
};
const raw = seed.questionnaires.find((q) => q.key === 'parcours')!;
const questions = new Map(seed.questions.map((q) => [q.key, q]));
const libraryRules = new Map(seed.rules.map((r) => [r.key, r]));

const snapshot = {
  key: raw.key,
  title: raw.title,
  description: raw.description,
  sections: raw.sections.map((s) => ({
    title: s.title,
    intro: s.intro,
    optional: s.optional,
    questions: s.items.map((i) => ({
      ...questions.get(i.question)!,
      required: i.required,
      show_if: i.show_if,
      auto_answer: i.auto_answer,
    })),
  })),
  outcomes: raw.outcomes as unknown as Outcome[],
  rules: raw.rules.map((u) => ({
    ...libraryRules.get(u.rule)!,
    points: u.points,
    override: u.override,
  })) as Rule[],
  flags: [],
  suggestions: [],
  contacts: [],
} as unknown as QuestionnaireSnapshot;

const run = (answers: Answers) => evaluate(answers, snapshot.rules, snapshot.outcomes);

describe('questionnaire « parcours »', () => {
  it('compte au plus 12 questions, et 9 au plus pour un parcours type', () => {
    expect(visibleQuestions(snapshot, {}, false).length).toBeLessThanOrEqual(5);
    const student: Answers = { p_goal: 'both', p_difficulty: 'yes', p_work_plan: 'soon' };
    expect(snapshot.sections.flatMap((s) => s.questions).length).toBe(12);
    expect(visibleQuestions(snapshot, student, false).length).toBe(12);
    const studies: Answers = { p_goal: 'studies', p_difficulty: 'yes', p_stage: 'studies' };
    expect(visibleQuestions(snapshot, studies, false).length).toBe(9);
  });

  it("sans difficulté déclarée : résultat d'information, jamais négatif (R-INFO-02)", () => {
    const result = run({ p_goal: 'info', p_difficulty: 'no' });
    expect(result.outcome).toBe('info');
    expect(result.suggestions).toContain('p_free_resources');
  });

  it('réponses incertaines : information générale et contact (R-INFO-01)', () => {
    const result = run({ p_goal: 'studies', p_difficulty: 'prefer_not' });
    expect(result.outcome).toBe('info');
    expect(result.suggestions).toContain('p_general_info');
  });

  it('difficultés aux examens sans accompagnement : pôle handicap (R-ACA-01, R-ACA-02)', () => {
    const result = run({
      p_goal: 'studies',
      p_stage: 'studies',
      p_difficulty: 'yes',
      p_situations: ['exams', 'focus'],
      p_support: ['none'],
    });
    expect(result.outcome).toBe('studies');
    expect(result.matched.map((m) => m.key)).toEqual(
      expect.arrayContaining(['R_ACA_01', 'R_ACA_02', 'R_STAGE_STUDIES']),
    );
    expect(result.suggestions).toContain('p_exam_adapt');
  });

  it('déjà suivi(e) par le pôle : réévaluer les besoins (R-ACA-03)', () => {
    const result = run({
      p_goal: 'studies',
      p_difficulty: 'yes',
      p_situations: ['exams'],
      p_support: ['pole'],
    });
    expect(result.outcome).toBe('followed');
    expect(result.suggestions).toContain('p_review_needs');
  });

  it('les deux axes restent indépendants : études et monde du travail', () => {
    const result = run({
      p_goal: 'both',
      p_difficulty: 'sometimes',
      p_situations: ['exams', 'internship'],
      p_work_plan: 'soon',
      p_work_difficulty: 'maybe',
    });
    expect(result.outcome).toBe('both');
    expect(result.suggestions).toEqual(expect.arrayContaining(['p_exam_adapt', 'p_rqth_info']));
  });

  it('alternance en cours avec un besoin : référent handicap et médecine du travail (R-PRO-03)', () => {
    const result = run({
      p_goal: 'work',
      p_stage: 'alternance',
      p_difficulty: 'no',
      p_work_plan: 'current',
      p_work_difficulty: 'yes',
      p_rqth_know: 'not_at_all',
    });
    expect(result.outcome).toBe('work');
    expect(result.suggestions).toContain('p_alternance_contacts');
    expect(result.flags).toContain('p_rqth_learn');
  });

  it('pas de projet professionnel immédiat : ressources pour anticiper (R-PRO-02)', () => {
    const result = run({ p_goal: 'work', p_difficulty: 'no', p_work_plan: 'none' });
    expect(result.outcome).toBe('info');
    expect(result.suggestions).toContain('p_anticipate');
  });

  it('chaque règle est expliquée, sourcée et datée', () => {
    for (const rule of snapshot.rules) {
      expect(rule.explanation?.fr, rule.key).toBeTruthy();
      expect(rule.source?.fr, rule.key).toBeTruthy();
      expect(rule.validated_on, rule.key).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});
