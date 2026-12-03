import { describe, expect, it } from 'vitest';

import { buildReport } from '../lib/analyze';
import { buildAllChecks } from '../lib/analyze/checks';
import { scoreChecks } from '../lib/analyze/score';
import type { Check } from '../lib/types';

import { makeBadSnapshot, makeSnapshot } from './fixtures';

const OPTIONS = { id: 'report-1', tabId: 1, summarySentences: 4 };

describe('buildReport', () => {
  it('scores a healthy page highly and leaves no top issues', () => {
    const report = buildReport(makeSnapshot(), OPTIONS);
    expect(report.score.total).toBeGreaterThanOrEqual(95);
    expect(report.score.grade).toBe('Excellent');
    expect(report.topIssues).toEqual([]);
    expect(report.summary.sentences.length).toBeGreaterThan(0);
    expect(report.content.stats.words).toBeGreaterThan(50);
    expect(report.identity.schemaTypes).toContain('Article');
    expect(report.technical.https).toBe(true);
  });

  it('finds the expected failures on a bad page', () => {
    const report = buildReport(makeBadSnapshot(), OPTIONS);
    expect(report.score.total).toBeLessThan(40);
    expect(report.topIssues.length).toBeGreaterThan(0);
    expect(report.topIssues[0]?.status).toBe('fail');

    const ids = report.checks.map((check) => check.id);
    expect(ids).toContain('seo-title');
    expect(ids).toContain('seo-description');
    expect(ids).toContain('seo-h1');
    expect(ids).toContain('a11y-image-alt');
    expect(ids).toContain('a11y-form-labels');
    expect(ids).toContain('a11y-button-names');
    expect(ids).toContain('tech-https');
    expect(ids).toContain('tech-insecure-forms');

    expect(report.checks.find((check) => check.id === 'seo-title')?.status).toBe('fail');
    expect(report.checks.find((check) => check.id === 'a11y-image-alt')?.status).toBe('fail');
    expect(report.checks.find((check) => check.id === 'a11y-button-names')?.status).toBe('fail');
    expect(report.checks.find((check) => check.id === 'tech-mixed-content')?.status).toBe('na');
    expect(report.accessibility.duplicateIds).toBe(3);
  });

  it('marks title length boundaries as warnings', () => {
    const report = buildReport(makeSnapshot({ title: 'x'.repeat(61) }), OPTIONS);
    const title = report.checks.find((check) => check.id === 'seo-title');
    expect(title?.status).toBe('warn');
    expect(report.score.total).toBeLessThan(100);
  });

  it('does not penalize a page with no images for alt coverage', () => {
    const report = buildReport(
      makeSnapshot({
        counts: {
          images: 0,
          imagesMissingAlt: 0,
          decorativeImages: 0,
          trackingPixels: 0,
        },
      }),
      OPTIONS,
    );
    const alt = report.checks.find((check) => check.id === 'a11y-image-alt');
    expect(alt?.status).toBe('na');
    expect(report.score.total).toBeGreaterThanOrEqual(90);
  });

  it('adds a selection summary when the snapshot has selected text', () => {
    const report = buildReport(
      makeSnapshot({
        selection:
          'The garden rewards attention. The soil is the first budget. Water deeply but less often.',
      }),
      OPTIONS,
    );
    expect(report.selection).not.toBeNull();
    expect(report.selection?.keywords.length).toBeGreaterThan(0);
    expect(report.selection?.readingTimeMin).toBeGreaterThanOrEqual(1);
  });

  it('is deterministic for the same snapshot except for the scan timestamp', () => {
    const first = buildReport(makeSnapshot(), OPTIONS);
    const second = buildReport(makeSnapshot(), OPTIONS);
    expect(second.score).toEqual(first.score);
    expect(second.checks).toEqual(first.checks);
    expect(second.summary).toEqual(first.summary);
  });
});

describe('scoreChecks', () => {
  const base = (overrides: Partial<Check>): Check => ({
    id: 'x',
    label: 'X',
    status: 'pass',
    detail: '',
    weight: 1,
    category: 'seo',
    ...overrides,
  });

  it('gives warning half credit and failure no credit', () => {
    const pattern = (category: Check['category']): Check[] => [
      base({ id: `${category}-a`, category, status: 'pass', weight: 10 }),
      base({ id: `${category}-b`, category, status: 'warn', weight: 10 }),
      base({ id: `${category}-c`, category, status: 'fail', weight: 10 }),
    ];
    const score = scoreChecks([
      ...pattern('seo'),
      ...pattern('accessibility'),
      ...pattern('technical'),
    ]);
    expect(score.categories.find((category) => category.id === 'seo')?.score).toBe(50);
    expect(score.total).toBe(50);
  });

  it('excludes not-applicable checks from the denominator', () => {
    const score = scoreChecks([
      base({ id: 'a', status: 'pass', weight: 10 }),
      base({ id: 'b', status: 'na', weight: 100 }),
    ]);
    expect(score.categories.find((category) => category.id === 'seo')?.score).toBe(100);
  });

  it('does not crash when a category has no applicable checks', () => {
    const checks = buildAllChecks(makeSnapshot({ counts: { images: 0 } }));
    const score = scoreChecks(checks);
    expect(Number.isFinite(score.total)).toBe(true);
    expect(score.total).toBeGreaterThanOrEqual(0);
  });
});
