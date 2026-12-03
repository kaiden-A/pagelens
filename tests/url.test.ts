import { describe, expect, it } from 'vitest';

import { buildBrief, buildMarkdown, reportToJson } from '../lib/report-format';
import {
  formatBytes,
  formatMs,
  isExcludedUrl,
  isHttpUrl,
  isRestrictedUrl,
  normalizeHost,
  prettyUrl,
  safeHttpHref,
  stripQuery,
} from '../lib/url';

import { makeReport } from './fixtures';

describe('URL helpers', () => {
  it('normalizes hosts and strips www', () => {
    expect(normalizeHost('https://www.Example.com/path?q=1')).toBe('example.com');
    expect(normalizeHost('*.bank.example.com')).toBe('bank.example.com');
  });

  it('matches exact domains and subdomains in exclusions', () => {
    expect(isExcludedUrl('https://bank.example.com/account', ['bank.example.com'])).toBe(true);
    expect(isExcludedUrl('https://m.bank.example.com/account', ['bank.example.com'])).toBe(true);
    expect(isExcludedUrl('https://bank.example.com.evil.test', ['bank.example.com'])).toBe(false);
  });

  it('strips query strings and fragments for history', () => {
    expect(stripQuery('https://example.com/a/b?token=secret#hash')).toEqual({
      url: 'https://example.com/a/b',
      path: '/a/b',
    });
  });

  it('classifies restricted schemes and hosts', () => {
    expect(isHttpUrl('https://example.com')).toBe(true);
    expect(isHttpUrl('chrome://extensions')).toBe(false);
    expect(isRestrictedUrl('chrome://extensions')).toBe(true);
    expect(isRestrictedUrl('https://chromewebstore.google.com/detail/x')).toBe(true);
    expect(isRestrictedUrl('https://example.com')).toBe(false);
    expect(isRestrictedUrl('file:///C:/secret.html')).toBe(true);
  });

  it('only allows safe http(s) links in the report', () => {
    expect(safeHttpHref('https://example.com/a')).toBe('https://example.com/a');
    expect(safeHttpHref('javascript:alert(1)')).toBeNull();
    expect(safeHttpHref('mailto:a@example.com')).toBeNull();
  });

  it('formats bytes, times, and long URLs', () => {
    expect(formatBytes(0)).toBe('—');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(2 * 1024 * 1024)).toBe('2.0 MB');
    expect(formatMs(120)).toBe('120 ms');
    expect(formatMs(1500)).toBe('1.50 s');
    expect(prettyUrl('https://example.com/very/long/path', 20)).toContain('example.com');
  });
});

describe('report formatting', () => {
  const report = makeReport();

  it('builds a compact brief with the score and summary', () => {
    const brief = buildBrief(report);
    expect(brief).toContain('# PageLens summary');
    expect(brief).toContain('Page score: 92/100');
    expect(brief).toContain('A small garden rewards attention');
    expect(brief).toContain('Nothing was uploaded');
  });

  it('builds a full markdown report with the main sections', () => {
    const markdown = buildMarkdown(report);
    expect(markdown).toContain('## Search & sharing');
    expect(markdown).toContain('## Accessibility');
    expect(markdown).toContain('## Technical details');
    expect(markdown).toContain('### Heading structure');
  });

  it('serializes the report as valid JSON', () => {
    const parsed = JSON.parse(reportToJson(report)) as { id: string; score: { total: number } };
    expect(parsed.id).toBe('report-1');
    expect(parsed.score.total).toBe(92);
  });
});
