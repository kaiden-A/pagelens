const RESTRICTED_SCHEMES = [
  'chrome:',
  'chrome-extension:',
  'edge:',
  'about:',
  'devtools:',
  'view-source:',
  'moz-extension:',
  'opera:',
];

const RESTRICTED_HOSTS = [
  'chromewebstore.google.com',
  'chrome.google.com',
  'microsoftedge.microsoft.com',
];

export function hostFromUrl(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
}

export function normalizeHost(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/^\*\./, '')
    .replace(/^www\./, '')
    .replace(/:\d+$/, '');
}

export function isHttpUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

export function isRestrictedUrl(url: string): boolean {
  const lower = url.toLowerCase();
  if (!lower) return true;
  if (RESTRICTED_SCHEMES.some((scheme) => lower.startsWith(scheme))) return true;
  if (lower.startsWith('file:')) return true;
  try {
    const { hostname, protocol } = new URL(url);
    if (protocol !== 'http:' && protocol !== 'https:') return true;
    return RESTRICTED_HOSTS.some(
      (host) => hostname === host || hostname.endsWith(`.${host}`),
    );
  } catch {
    return true;
  }
}

export function isExcludedUrl(url: string, patterns: string[]): boolean {
  if (patterns.length === 0) return false;
  const host = normalizeHost(hostFromUrl(url));
  if (!host) return false;
  return patterns.some((pattern) => {
    const normalized = normalizeHost(pattern);
    if (!normalized) return false;
    return host === normalized || host.endsWith(`.${normalized}`);
  });
}

export function stripQuery(url: string): { url: string; path: string } {
  try {
    const parsed = new URL(url);
    const path = parsed.pathname || '/';
    return {
      url: `${parsed.origin}${path}`,
      path,
    };
  } catch {
    return { url, path: '/' };
  }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = units[0];
  for (let i = 1; i < units.length && value >= 1024; i += 1) {
    value /= 1024;
    unit = units[i];
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${unit}`;
}

export function formatMs(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(ms < 10_000 ? 2 : 1)} s`;
}

export function truncate(value: string, max: number): string {
  if (value.length <= max) return value;
  return `${value.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

export function prettyUrl(url: string, max = 72): string {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    const rest = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    const clean = rest === '/' ? parsed.host : `${parsed.host}${rest}`;
    return truncate(clean, max);
  } catch {
    return truncate(url, max);
  }
}

export function safeHttpHref(href: string): string | null {
  try {
    const parsed = new URL(href);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}
