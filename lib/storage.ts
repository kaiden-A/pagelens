import { browser } from 'wxt/browser';

import {
  CACHE_TTL_MS,
  DEFAULT_SETTINGS,
  HISTORY_LIMIT,
  REPORT_TTL_MS,
  REPORT_VERSION,
  STORAGE_KEYS,
} from './constants';
import type { HistoryEntry, Report, Settings } from './types';
import { stripQuery } from './url';

type StoredTab = {
  id: string;
  url: string;
  scannedAt: number;
};

export async function getSettings(): Promise<Settings> {
  try {
    const stored = await browser.storage.sync.get<{ settings?: Partial<Settings> }>(
      STORAGE_KEYS.settings,
    );
    const settings = stored.settings ?? {};
    return {
      ...DEFAULT_SETTINGS,
      ...settings,
      excludedDomains: Array.isArray(settings.excludedDomains)
        ? settings.excludedDomains
        : DEFAULT_SETTINGS.excludedDomains,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(settings: Settings): Promise<void> {
  await browser.storage.sync.set({ [STORAGE_KEYS.settings]: settings });
}

export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  const current = await getSettings();
  const next: Settings = { ...current, ...patch };
  await saveSettings(next);
  return next;
}

export function watchSettings(callback: (settings: Settings) => void): () => void {
  const listener = (
    changes: Record<string, { newValue?: unknown }>,
    areaName: string,
  ) => {
    if (areaName !== 'sync' || !(STORAGE_KEYS.settings in changes)) return;
    const next = changes[STORAGE_KEYS.settings]?.newValue as Partial<Settings> | undefined;
    if (!next) return;
    callback({
      ...DEFAULT_SETTINGS,
      ...next,
      excludedDomains: Array.isArray(next.excludedDomains)
        ? next.excludedDomains
        : DEFAULT_SETTINGS.excludedDomains,
    });
  };
  browser.storage.onChanged.addListener(listener);
  return () => browser.storage.onChanged.removeListener(listener);
}

export async function saveReport(report: Report): Promise<void> {
  const tab: StoredTab = {
    id: report.id,
    url: report.url,
    scannedAt: report.scannedAt,
  };
  await browser.storage.session.set({
    [`${STORAGE_KEYS.reportPrefix}${report.id}`]: report,
    [`${STORAGE_KEYS.tabPrefix}${report.tabId}`]: tab,
  });
  void pruneReports();
}

export async function getReport(id: string): Promise<Report | null> {
  try {
    const key = `${STORAGE_KEYS.reportPrefix}${id}`;
    const stored = await browser.storage.session.get<Record<string, Report>>(key);
    const report = stored[key] ?? null;
    if (!report) return null;
    if (report.version !== REPORT_VERSION || Date.now() - report.scannedAt > REPORT_TTL_MS) {
      await browser.storage.session.remove(key);
      return null;
    }
    return report;
  } catch {
    return null;
  }
}

export async function getCachedForTab(
  tabId: number,
  maxAge = CACHE_TTL_MS,
): Promise<Report | null> {
  try {
    const tabKey = `${STORAGE_KEYS.tabPrefix}${tabId}`;
    const storedTab = await browser.storage.session.get<Record<string, StoredTab>>(tabKey);
    const tab = storedTab[tabKey];
    if (!tab) return null;
    if (Date.now() - tab.scannedAt > maxAge) {
      await browser.storage.session.remove(tabKey);
      return null;
    }
    const report = await getReport(tab.id);
    if (!report) {
      await browser.storage.session.remove(tabKey);
      return null;
    }
    return report;
  } catch {
    return null;
  }
}

export async function clearTabCache(tabId: number): Promise<void> {
  try {
    await browser.storage.session.remove(`${STORAGE_KEYS.tabPrefix}${tabId}`);
  } catch {
    // Session storage is best effort.
  }
}

export async function pruneReports(): Promise<void> {
  try {
    const all = await browser.storage.session.get<Record<string, unknown>>(null);
    const now = Date.now();
    const remove: string[] = [];
    const liveReportIds = new Set<string>();

    for (const [key, value] of Object.entries(all)) {
      if (key.startsWith(STORAGE_KEYS.reportPrefix)) {
        const report = value as Report;
        if (!report?.scannedAt || now - report.scannedAt > REPORT_TTL_MS) {
          remove.push(key);
        } else {
          liveReportIds.add(report.id);
        }
      }
    }

    for (const [key, value] of Object.entries(all)) {
      if (key.startsWith(STORAGE_KEYS.tabPrefix)) {
        const tab = value as StoredTab;
        if (!tab?.id || !liveReportIds.has(tab.id)) remove.push(key);
      }
    }

    if (remove.length > 0) await browser.storage.session.remove(remove);
  } catch {
    // Pruning is best effort; never fail a scan because cleanup failed.
  }
}

export async function clearSessionReports(): Promise<void> {
  try {
    await browser.storage.session.clear();
  } catch {
    // Best effort.
  }
}

export async function getHistory(): Promise<HistoryEntry[]> {
  try {
    const stored = await browser.storage.local.get<{ history?: HistoryEntry[] }>(
      STORAGE_KEYS.history,
    );
    return Array.isArray(stored.history) ? stored.history : [];
  } catch {
    return [];
  }
}

export async function addHistory(report: Report): Promise<void> {
  const entry: HistoryEntry = {
    id: report.id,
    url: stripQuery(report.url).url,
    host: report.host,
    path: stripQuery(report.url).path,
    title: report.title,
    score: report.score.total,
    scannedAt: report.scannedAt,
  };

  const history = await getHistory();
  const next = [
    entry,
    ...history.filter((item) => item.url !== entry.url),
  ].slice(0, HISTORY_LIMIT);

  await browser.storage.local.set({ [STORAGE_KEYS.history]: next });
}

export async function removeHistoryEntry(id: string): Promise<void> {
  const history = await getHistory();
  await browser.storage.local.set({
    [STORAGE_KEYS.history]: history.filter((entry) => entry.id !== id),
  });
}

export async function clearHistory(): Promise<void> {
  await browser.storage.local.remove(STORAGE_KEYS.history);
}

export function watchHistory(callback: (history: HistoryEntry[]) => void): () => void {
  const listener = (
    changes: Record<string, { newValue?: unknown }>,
    areaName: string,
  ) => {
    if (areaName !== 'local' || !(STORAGE_KEYS.history in changes)) return;
    const next = changes[STORAGE_KEYS.history]?.newValue as HistoryEntry[] | undefined;
    callback(Array.isArray(next) ? next : []);
  };
  browser.storage.onChanged.addListener(listener);
  return () => browser.storage.onChanged.removeListener(listener);
}
