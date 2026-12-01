import { describe, expect, it } from 'vitest';
import { auditSummary, ruleIssues } from './rule-audit';
import type { LibraryRule } from './admin-api.service';

const text = (fr: string) => ({ fr, en: fr });
const today = new Date(2026, 11, 1);

function rule(extra: Partial<LibraryRule> = {}): LibraryRule {
  return {
    id: 1,
    key: 'R_X',
    condition: { q: 'a', in: ['b'] },
    explanation: text('Parce que.'),
    source: text('Code du travail'),
    source_url: null,
    validated_on: '2026-06-01',
    flags: [],
    suggestions: [],
    contacts: [],
    used_in: [],
    ...extra,
  };
}

describe('ruleIssues', () => {
  it('accepte une règle expliquée, sourcée et récente', () => {
    expect(ruleIssues(rule(), today)).toEqual([]);
  });

  it('signale explication, source et validation manquantes', () => {
    expect(
      ruleIssues(rule({ explanation: null, source: text(' '), validated_on: null }), today),
    ).toEqual(['no_expl', 'no_source', 'never']);
  });

  it('demande une revalidation après 12 mois', () => {
    expect(ruleIssues(rule({ validated_on: '2025-11-30' }), today)).toEqual(['stale']);
    expect(ruleIssues(rule({ validated_on: '2025-12-02' }), today)).toEqual([]);
  });
});

describe('auditSummary', () => {
  it('compte les règles à compléter', () => {
    const summary = auditSummary(
      [rule(), rule({ explanation: null }), rule({ validated_on: null, source: null })],
      today,
    );
    expect(summary).toEqual({ missing_expl: 1, missing_source: 1, stale: 1, ok: false });
  });
});
