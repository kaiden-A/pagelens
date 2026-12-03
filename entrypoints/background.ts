import { browser } from 'wxt/browser';

import { buildReport } from '@/lib/analyze';
import { CACHE_TTL_MS, SCAN_TIMEOUT_MS } from '@/lib/constants';
import { extractPageSnapshot } from '@/lib/extract-page';
import { errorReportUrl, reportUrl } from '@/lib/messaging';
import {
  addHistory,
  clearTabCache,
  getCachedForTab,
  getSettings,
  pruneReports,
  saveReport,
} from '@/lib/storage';
import type {
  AppError,
  ErrorCode,
  HighlightRequest,
  Report,
  Response,
  ScanRequest,
} from '@/lib/types';
import {
  hostFromUrl,
  isExcludedUrl,
  isHttpUrl,
  isRestrictedUrl,
} from '@/lib/url';

class PageLensError extends Error {
  code: ErrorCode;

  constructor(code: ErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

function appError(code: ErrorCode, message: string): AppError {
  return { code, message };
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(
        new PageLensError(
          'SCAN_TIMEOUT',
          'The page took too long to inspect. It may be too large or busy.',
        ),
      );
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function mapInjectionError(error: unknown): PageLensError {
  if (error instanceof PageLensError) return error;
  const message = error instanceof Error ? error.message : String(error);
  if (/cannot access a chrome|extensions gallery|cannot be scripted/i.test(message)) {
    return new PageLensError(
      'RESTRICTED_PAGE',
      'Chrome does not allow extensions to inspect this page.',
    );
  }
  if (/no tab with id/i.test(message)) {
    return new PageLensError('TAB_CLOSED', 'The page this report belongs to is no longer open.');
  }
  if (/frame.*(removed|navigated)|navigated|detached/i.test(message)) {
    return new PageLensError(
      'PAGE_NAVIGATED',
      'The page navigated while PageLens was reading it. Try again.',
    );
  }
  if (/missing host permission|cannot access contents|permission/i.test(message)) {
    return new PageLensError(
      'NO_HOST_ACCESS',
      'Chrome has not granted access to this tab. Click the page, then try again.',
    );
  }
  return new PageLensError(
    'INJECTION_FAILED',
    message || 'The page did not allow PageLens to read it.',
  );
}

function assertScannableUrl(url: string): void {
  if (/^file:/i.test(url)) {
    throw new PageLensError(
      'NO_HOST_ACCESS',
      'Open the extension details in chrome://extensions and enable “Allow access to file URLs” to inspect local files.',
    );
  }
  if (isRestrictedUrl(url)) {
    throw new PageLensError(
      'RESTRICTED_PAGE',
      'Chrome blocks extensions from reading browser pages, the Chrome Web Store, PDFs, and internal pages.',
    );
  }
  if (url && !isHttpUrl(url)) {
    throw new PageLensError('RESTRICTED_PAGE', 'This page is not a normal website.');
  }
}

async function getActiveTab(): Promise<Browser.tabs.Tab> {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  if (!tab?.id) {
    throw new PageLensError('NO_ACTIVE_TAB', 'No active tab was found.');
  }
  return tab;
}

async function getTab(tabId: number): Promise<Browser.tabs.Tab> {
  try {
    return await browser.tabs.get(tabId);
  } catch {
    throw new PageLensError('TAB_CLOSED', 'The page this report belongs to is no longer open.');
  }
}

async function setBadge(tabId: number, score: number, host: string, enabled: boolean) {
  if (!enabled) {
    await clearBadge(tabId);
    return;
  }
  const color =
    score >= 90
      ? '#15803D'
      : score >= 75
        ? '#B45309'
        : score >= 60
          ? '#C2410C'
          : '#B91C1C';
  try {
    await browser.action.setBadgeText({ tabId, text: String(score) });
    await browser.action.setBadgeBackgroundColor({ tabId, color });
    await browser.action.setTitle({
      tabId,
      title: `PageLens — ${score}/100 · ${host}`,
    });
  } catch {
    // The tab may have closed while the scan was running.
  }
}

async function clearBadge(tabId: number) {
  try {
    await browser.action.setBadgeText({ tabId, text: '' });
    await browser.action.setTitle({ tabId, title: 'Inspect this page with PageLens' });
  } catch {
    // Best effort.
  }
}

async function scanTab(
  tabId: number,
  options: { selection?: string; force?: boolean; ignoreExclusions?: boolean } = {},
): Promise<Report> {
  const settings = await getSettings();
  const tab = await getTab(tabId);
  const knownUrl = tab.url || '';
  if (knownUrl) assertScannableUrl(knownUrl);

  if (!options.force && !options.selection) {
    const cached = await getCachedForTab(tabId, CACHE_TTL_MS);
    if (cached && (!knownUrl || cached.url === knownUrl)) {
      await setBadge(tabId, cached.score.total, cached.host, settings.showBadge);
      return cached;
    }
  }

  if (
    knownUrl &&
    !options.ignoreExclusions &&
    isExcludedUrl(knownUrl, settings.excludedDomains)
  ) {
    throw new PageLensError(
      'EXCLUDED_SITE',
      `${hostFromUrl(knownUrl)} is on your PageLens exclusion list.`,
    );
  }

  let result: Browser.scripting.InjectionResult<Awaited<ReturnType<typeof extractPageSnapshot>>>[];
  try {
    result = await withTimeout(
      browser.scripting.executeScript({
        target: { tabId },
        func: extractPageSnapshot,
        args: [{ selection: options.selection || '' }],
      }),
      SCAN_TIMEOUT_MS,
    );
  } catch (error) {
    throw mapInjectionError(error);
  }

  const snapshot = result[0]?.result;
  if (!snapshot) {
    throw new PageLensError(
      'INJECTION_FAILED',
      'The page returned no data. It may have navigated while PageLens was reading it.',
    );
  }

  if (!options.ignoreExclusions && isExcludedUrl(snapshot.url, settings.excludedDomains)) {
    throw new PageLensError(
      'EXCLUDED_SITE',
      `${snapshot.host} is on your PageLens exclusion list.`,
    );
  }

  const report = buildReport(snapshot, {
    id: crypto.randomUUID(),
    tabId,
    summarySentences: settings.summarySentences,
  });

  await saveReport(report);
  await setBadge(tabId, report.score.total, report.host, settings.showBadge);

  if (settings.saveHistory && !isExcludedUrl(report.url, settings.excludedDomains)) {
    try {
      await addHistory(report);
    } catch {
      // History is optional; don't fail a scan because local storage is full.
    }
  }

  return report;
}

async function scanActiveTab(options: {
  force?: boolean;
  ignoreExclusions?: boolean;
  selection?: string;
}): Promise<Report> {
  const tab = await getActiveTab();
  if (!tab.id) {
    throw new PageLensError('NO_ACTIVE_TAB', 'No active tab was found.');
  }
  return scanTab(tab.id, options);
}

async function highlightOnTab(request: HighlightRequest): Promise<boolean> {
  const selector = request.selector.trim();
  if (!selector || selector.length > 400) return false;

  try {
    const results = await withTimeout(
      browser.scripting.executeScript({
        target: { tabId: request.tabId },
        func: (targetSelector: string) => {
          try {
            const element = document.querySelector(targetSelector);
            if (!(element instanceof HTMLElement)) return false;
            const previousOutline = element.style.outline;
            const previousOffset = element.style.outlineOffset;
            element.scrollIntoView({ behavior: 'smooth', block: 'center' });
            element.style.outline = '3px solid #D97706';
            element.style.outlineOffset = '4px';
            window.setTimeout(() => {
              element.style.outline = previousOutline;
              element.style.outlineOffset = previousOffset;
            }, 2600);
            return true;
          } catch {
            return false;
          }
        },
        args: [selector],
      }),
      4000,
    );
    return Boolean(results[0]?.result);
  } catch (error) {
    throw mapInjectionError(error);
  }
}

async function setupContextMenus(): Promise<void> {
  try {
    await browser.contextMenus.removeAll();
    browser.contextMenus.create({
      id: 'pagelens-page',
      title: 'Inspect page with PageLens',
      contexts: ['page', 'action'],
    });
    browser.contextMenus.create({
      id: 'pagelens-selection',
      title: 'Analyze selection with PageLens',
      contexts: ['selection'],
    });
  } catch {
    // Menus are a convenience; the popup and shortcut still work.
  }
}

async function openReportFor(tabId: number, options: { selection?: string } = {}) {
  const report = await scanTab(tabId, options);
  await browser.tabs.create({ url: reportUrl(report.id) });
}

async function openErrorFor(error: unknown, host = '') {
  const mapped = mapInjectionError(error);
  await browser.tabs.create({ url: errorReportUrl(appError(mapped.code, mapped.message), host) });
}

async function handleMessage(
  message: unknown,
): Promise<Response<{ reportId: string } | { reportId: string | null } | { highlighted: boolean }>> {
  if (!message || typeof message !== 'object' || !('type' in message)) {
    return {
      ok: false,
      error: appError('UNKNOWN', 'PageLens received an unknown message.'),
    };
  }

  const request = message as ScanRequest | HighlightRequest | { type: 'cached'; tabId?: number };

  try {
    if (request.type === 'scan') {
      const report =
        typeof request.tabId === 'number'
          ? await scanTab(request.tabId, {
              force: request.force,
              ignoreExclusions: request.ignoreExclusions,
              selection: request.selection,
            })
          : await scanActiveTab({
              force: request.force,
              ignoreExclusions: request.ignoreExclusions,
              selection: request.selection,
            });
      return { ok: true, data: { reportId: report.id } };
    }

    if (request.type === 'cached') {
      const activeTab =
        typeof request.tabId === 'number' ? await getTab(request.tabId) : await getActiveTab();
      if (!activeTab.id) return { ok: true, data: { reportId: null } };
      const cached = await getCachedForTab(activeTab.id, CACHE_TTL_MS);
      if (cached && activeTab.url && cached.url !== activeTab.url) {
        return { ok: true, data: { reportId: null } };
      }
      return { ok: true, data: { reportId: cached?.id ?? null } };
    }

    if (request.type === 'highlight') {
      const highlighted = await highlightOnTab(request);
      return { ok: true, data: { highlighted } };
    }

    return {
      ok: false,
      error: appError('UNKNOWN', 'PageLens received an unsupported request.'),
    };
  } catch (error) {
    const mapped = mapInjectionError(error);
    return { ok: false, error: appError(mapped.code, mapped.message) };
  }
}

function isTrustedSender(sender: Browser.runtime.MessageSender): boolean {
  if (sender.id !== browser.runtime.id) return false;
  const url = sender.url || '';
  return url.startsWith(browser.runtime.getURL(''));
}

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener((details) => {
    void setupContextMenus();
    if (details.reason === 'install') {
      void browser.tabs.create({ url: browser.runtime.getURL('/welcome.html') });
    }
  });

  browser.runtime.onStartup.addListener(() => {
    void setupContextMenus();
    void pruneReports();
  });

  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!isTrustedSender(sender)) {
      sendResponse({
        ok: false,
        error: appError('UNKNOWN', 'This sender is not allowed to use PageLens.'),
      } satisfies Response);
      return false;
    }
    void handleMessage(message)
      .then((response) => sendResponse(response))
      .catch(() =>
        sendResponse({
          ok: false,
          error: appError('UNKNOWN', 'PageLens could not complete the request.'),
        } satisfies Response),
      );
    return true;
  });

  browser.commands.onCommand.addListener((command) => {
    if (command !== 'open-report') return;
    void (async () => {
      try {
        const tab = await getActiveTab();
        if (!tab.id) throw new PageLensError('NO_ACTIVE_TAB', 'No active tab.');
        await openReportFor(tab.id);
      } catch (error) {
        await openErrorFor(error);
      }
    })();
  });

  browser.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId !== 'pagelens-page' && info.menuItemId !== 'pagelens-selection') {
      return;
    }
    if (!tab?.id) return;
    const selection =
      info.menuItemId === 'pagelens-selection' ? (info.selectionText || '') : '';
    void openReportFor(tab.id, { selection }).catch(async (error) => {
      await openErrorFor(error, hostFromUrl(tab.url || ''));
    });
  });

  browser.tabs.onUpdated.addListener((tabId, changeInfo) => {
    if (changeInfo.status === 'loading') {
      void clearTabCache(tabId);
      void clearBadge(tabId);
    }
  });

  browser.tabs.onRemoved.addListener((tabId) => {
    void clearTabCache(tabId);
  });
});
