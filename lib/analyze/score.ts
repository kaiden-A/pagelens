import type { Check, CheckCategory, ScoreSummary } from '../types';

const CATEGORY_META: Array<{ id: CheckCategory; label: string; weight: number }> = [
  { id: 'seo', label: 'Search', weight: 0.4 },
  { id: 'accessibility', label: 'Accessibility', weight: 0.35 },
  { id: 'technical', label: 'Technical', weight: 0.25 },
];

export function scoreChecks(checks: Check[]): ScoreSummary {
  const categories = CATEGORY_META.map((meta) => {
    const applicable = checks.filter(
      (check) => check.category === meta.id && check.status !== 'na',
    );
    const totalWeight = applicable.reduce((sum, check) => sum + check.weight, 0);
    const earned = applicable.reduce((sum, check) => {
      if (check.status === 'pass') return sum + check.weight;
      if (check.status === 'warn') return sum + check.weight * 0.5;
      return sum;
    }, 0);
    const score = totalWeight > 0 ? Math.round((earned / totalWeight) * 100) : 100;
    return { id: meta.id, label: meta.label, score, weight: meta.weight };
  });

  const total = Math.round(
    categories.reduce((sum, category) => sum + category.score * category.weight, 0),
  );
  const grade =
    total >= 90
      ? 'Excellent'
      : total >= 75
        ? 'Good'
        : total >= 60
          ? 'Needs work'
          : 'Poor';

  return { total, grade, label: `${total}/100`, categories };
}

export function topIssues(checks: Check[], limit = 5): Check[] {
  const rank: Record<string, number> = { fail: 0, warn: 1, pass: 2, info: 3 };
  return [...checks]
    .filter((check) => check.status === 'fail' || check.status === 'warn')
    .sort(
      (a, b) =>
        (rank[a.status] ?? 9) - (rank[b.status] ?? 9) ||
        b.weight - a.weight ||
        a.label.localeCompare(b.label),
    )
    .slice(0, limit);
}
