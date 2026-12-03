import { browser } from 'wxt/browser';

import type { AppError, ErrorCode, Request, Response } from './types';

export async function sendMessage<T = unknown>(
  request: Request,
): Promise<Response<T>> {
  try {
    const response = (await browser.runtime.sendMessage(request)) as
      | Response<T>
      | undefined;
    if (!response) {
      return {
        ok: false,
        error: {
          code: 'UNKNOWN',
          message: 'The PageLens service worker did not respond. Try reopening the popup.',
        },
      };
    }
    return response;
  } catch (error) {
    return {
      ok: false,
      error: {
        code: 'UNKNOWN',
        message:
          error instanceof Error
            ? error.message
            : 'PageLens could not reach the service worker.',
      },
    };
  }
}

export function reportUrl(id: string): string {
  return browser.runtime.getURL(`/report.html?id=${encodeURIComponent(id)}`);
}

export function errorReportUrl(error: AppError, host = ''): string {
  const params = new URLSearchParams({
    error: error.code,
    message: error.message,
  });
  if (host) params.set('host', host);
  return browser.runtime.getURL(`/report.html?${params.toString()}`);
}

export async function openReport(id: string): Promise<void> {
  await browser.tabs.create({ url: reportUrl(id) });
}

export async function openErrorReport(error: AppError, host = ''): Promise<void> {
  await browser.tabs.create({ url: errorReportUrl(error, host) });
}

export const ERROR_COPY: Record<ErrorCode, { title: string; body: string; action: string }> = {
  RESTRICTED_PAGE: {
    title: 'PageLens can’t read this page',
    body: 'Chrome does not let extensions read browser pages, the Web Store, PDFs, or local files.',
    action: 'Open a normal website and try again.',
  },
  NO_ACTIVE_TAB: {
    title: 'No active page',
    body: 'PageLens couldn’t find the page you were on.',
    action: 'Open a website, then click PageLens.',
  },
  NO_HOST_ACCESS: {
    title: 'PageLens needs access',
    body: 'Chrome only gives access after you click PageLens, use the shortcut, or choose it from the right-click menu.',
    action: 'Click the page, then open PageLens again.',
  },
  INJECTION_FAILED: {
    title: 'The page didn’t respond',
    body: 'The page may have changed, blocked the scan, or be too large.',
    action: 'Reload the page and try again.',
  },
  SCAN_TIMEOUT: {
    title: 'The scan took too long',
    body: 'This page is too large or busy. PageLens stopped instead of hanging.',
    action: 'Reload the page or try a simpler page.',
  },
  PAGE_NAVIGATED: {
    title: 'The page changed during the scan',
    body: 'The page moved before the scan finished, so the report would be wrong.',
    action: 'Wait for the page to load, then scan again.',
  },
  EXCLUDED_SITE: {
    title: 'This site is blocked',
    body: 'You added this site to your exclusions. You can change that in settings.',
    action: 'Change it in settings, or use Scan once.',
  },
  REPORT_EXPIRED: {
    title: 'This report is gone',
    body: 'Reports last 30 minutes and then clear when Chrome closes.',
    action: 'Go back to the page and scan again.',
  },
  TAB_CLOSED: {
    title: 'The page is closed',
    body: 'The tab this report came from is no longer open.',
    action: 'Open the page and scan again.',
  },
  UNKNOWN: {
    title: 'Something went wrong',
    body: 'PageLens hit an unexpected error.',
    action: 'Try again. If it keeps happening, reload the extension.',
  },
};
