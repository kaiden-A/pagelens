import type { Settings } from './types';

export const REPORT_VERSION = 1;

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  autoScan: true,
  showBadge: true,
  saveHistory: true,
  summarySentences: 4,
  excludedDomains: [],
};

export const HISTORY_LIMIT = 25;
export const CACHE_TTL_MS = 45_000;
export const REPORT_TTL_MS = 30 * 60 * 1000;
export const SCAN_TIMEOUT_MS = 15_000;

export const STORAGE_KEYS = {
  settings: 'settings',
  history: 'history',
  reportPrefix: 'report:',
  tabPrefix: 'tab:',
} as const;

export const SUMMARY_SENTENCE_OPTIONS = [3, 4, 5] as const;

export const GRADE_LABELS: Record<string, string> = {
  Excellent: 'The important checks look healthy.',
  Good: 'A solid page with a few things worth tightening.',
  'Needs work': 'Several checks are failing; the fixes are listed below.',
  Poor: 'The page is missing a lot of foundational metadata or structure.',
};

export const CHECK_WEIGHTS_NOTE =
  'Page health is a PageLens heuristic, not a Google ranking, Lighthouse score, or axe result. The rules and weights are listed in each section.';
