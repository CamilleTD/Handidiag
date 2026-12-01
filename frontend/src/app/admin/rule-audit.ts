/**
 * Contrôle qualité des règles (moteur explicable) : chaque règle devrait être expliquée,
 * fondée sur une source et relue régulièrement. Fonctions pures, testées dans rule-audit.spec.ts.
 */
import type { LibraryRule } from './admin-api.service';

export type RuleIssue = 'no_expl' | 'no_source' | 'never' | 'stale';

/** Au-delà de ce délai, une règle validée est signalée « à revalider ». */
export const REVALIDATE_MONTHS = 12;

export function ruleIssues(
  rule: Pick<LibraryRule, 'explanation' | 'source' | 'validated_on'>,
  today: Date = new Date(),
): RuleIssue[] {
  const issues: RuleIssue[] = [];
  if (!rule.explanation?.fr?.trim()) issues.push('no_expl');
  if (!rule.source?.fr?.trim()) issues.push('no_source');
  if (!rule.validated_on) issues.push('never');
  else {
    const [y, m, d] = rule.validated_on.split('-').map(Number);
    const limit = new Date(y, m - 1 + REVALIDATE_MONTHS, d);
    if (limit < today) issues.push('stale');
  }
  return issues;
}

export function auditSummary(rules: LibraryRule[], today: Date = new Date()) {
  const all = rules.map((r) => ruleIssues(r, today));
  const count = (issue: RuleIssue) => all.filter((i) => i.includes(issue)).length;
  return {
    missing_expl: count('no_expl'),
    missing_source: count('no_source'),
    stale: count('stale') + count('never'),
    ok: all.every((i) => i.length === 0),
  };
}
