import type { Check, Report } from './types';
import { formatBytes } from './url';

export function timeAgo(timestamp: number): string {
  const seconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
  if (seconds < 10) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(timestamp).toLocaleDateString();
}

export function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatIsoDate(value: string): string {
  if (!value) return '';
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return value;
  return new Date(timestamp).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function initials(host: string): string {
  const clean = host.replace(/^www\./, '');
  const first = clean.split('.')[0] || clean;
  return first.slice(0, 2).toUpperCase() || 'PL';
}

export function severityLabel(status: Check['status']): string {
  if (status === 'pass') return 'OK';
  if (status === 'warn') return 'Review';
  if (status === 'fail') return 'Fix';
  if (status === 'na') return 'Not checked';
  return 'Info';
}

function issueLine(check: Check): string {
  return `- **${check.label}** (${severityLabel(check.status)}): ${check.detail}`;
}

export function buildBrief(report: Report): string {
  const lines: string[] = [
    `# PageLens summary — ${report.title}`,
    '',
    `URL: ${report.url}`,
    `Scanned: ${formatDate(report.scannedAt)}`,
    `Page score: ${report.score.total}/100 (${report.score.grade}) — ${report.score.categories
      .map((category) => `${category.label} ${category.score}`)
      .join(' · ')}`,
    '',
    '## Summary',
    ...report.summary.sentences.map((sentence) => `- ${sentence}`),
    '',
    `Common words: ${report.summary.keywords
      .slice(0, 8)
      .map((keyword) => keyword.term)
      .join(', ') || '—'}`,
    '',
    `Stats: ${report.summary.wordCount.toLocaleString()} words · ${report.summary.readingTimeMin} min read · ${report.media.images.total} images · ${report.links.total} links · ${report.technical.domNodes.toLocaleString()} elements · ${formatBytes(report.technical.pageWeightBytes)}`,
    '',
    '## Problems',
    ...(report.topIssues.length ? report.topIssues.map(issueLine) : ['- No problems found.']),
    '',
    '## Checks',
    ...report.checks
      .filter((check) => check.status === 'fail' || check.status === 'warn')
      .map(issueLine),
    '',
    '_Made by PageLens. Nothing was uploaded._',
  ];
  return lines.join('\n');
}

export function buildMarkdown(report: Report): string {
  const lines: string[] = [
    `# ${report.title}`,
    '',
    `> ${report.url}`,
    '',
    `**Page score:** ${report.score.total}/100 (${report.score.grade})`,
    '',
    ...report.score.categories.map(
      (category) => `- ${category.label}: **${category.score}/100**`,
    ),
    '',
    '## Summary',
    ...report.summary.sentences.map((sentence) => `- ${sentence}`),
    '',
    `**Common words:** ${report.summary.keywords.map((keyword) => keyword.term).join(', ') || '—'}`,
    '',
    '## Page details',
    `- Site: ${report.identity.siteName || '—'}`,
    `- Author: ${report.identity.author || '—'}`,
    `- Type: ${report.identity.type || '—'}`,
    `- Published: ${report.identity.publishedTime || '—'}`,
    `- Modified: ${report.identity.modifiedTime || '—'}`,
    `- Language: ${report.lang || '—'}`,
    `- Generator: ${report.identity.generator || '—'}`,
    `- Structured data: ${report.identity.schemaTypes.join(', ') || '—'}`,
    '',
    '## Search & sharing',
    `- Title (${report.seo.titleLength} characters): ${report.seo.title || '—'}`,
    `- Description (${report.seo.descriptionLength} characters): ${report.seo.description || '—'}`,
    `- Canonical link: ${report.seo.canonical || '—'}`,
    `- Search indexing: ${report.seo.robots || '—'}`,
    `- Mobile view: ${report.seo.viewport || '—'}`,
    ...report.seo.checks.map(issueLine),
    '',
    '## Content',
    `- ${report.content.stats.words.toLocaleString()} words · ${report.content.stats.sentences.toLocaleString()} sentences · ${report.content.stats.paragraphs.toLocaleString()} paragraphs`,
    `- Reading time: ${report.content.stats.readingTimeMin} min`,
    report.content.readability
      ? `- Reading level: ${report.content.readability.score}/100 (${report.content.readability.label})`
      : '- Reading level: not estimated',
    `- Phrases: ${report.content.phrases.join(', ') || '—'}`,
    '',
    '### Heading structure',
    ...report.content.headings.map(
      (heading) => `${'  '.repeat(Math.max(0, heading.level - 1))}- H${heading.level}: ${heading.text}`,
    ),
    '',
    '## Accessibility',
    ...report.accessibility.checks.map(issueLine),
    '',
    '## Links',
    `- ${report.links.total} total · ${report.links.internal} internal · ${report.links.external} external · ${report.links.empty} unnamed`,
    `- Outside sites: ${report.links.domains
      .slice(0, 10)
      .map((domain) => `${domain.domain} (${domain.count})`)
      .join(', ') || '—'}`,
    '',
    '## Media',
    `- Images: ${report.media.images.total} total · ${report.media.images.missingAlt} missing descriptions · ${report.media.images.lazy} lazy · formats: ${report.media.images.formats.map((format) => `${format.domain} ${format.count}`).join(', ') || '—'}`,
    `- Frames: ${report.media.iframes.length} · Videos: ${report.media.videos.length} · Fonts: ${report.media.fonts.length}`,
    '',
    '## Technical details',
    `- Protocol: ${report.technical.https ? 'HTTPS' : 'Not HTTPS'}`,
    `- Page elements: ${report.technical.domNodes.toLocaleString()} · HTML: ${formatBytes(report.technical.htmlBytes)} · Page size: ${formatBytes(report.technical.pageWeightBytes)}`,
    `- Scripts: ${report.technical.scripts.length} · Blocking: ${report.technical.blockingScripts} · Inline: ${report.technical.inlineScripts}`,
    `- Forms: ${report.technical.forms.length} · Unsafe forms: ${report.technical.insecureForms}`,
    `- Scripts from other sites: ${report.technical.thirdPartyScriptHosts
      .map((host) => `${host.domain} (${host.count})`)
      .join(', ') || '—'}`,
    `- Technologies: ${report.technical.technologies
      .map((tech) => `${tech.name} (${tech.confidence})`)
      .join(', ') || '—'}`,
    `- Possible trackers: ${report.technical.trackers.map((tracker) => tracker.name).join(', ') || '—'}`,
    ...report.technical.checks.map(issueLine),
    '',
    `_Made ${formatDate(report.scannedAt)} by PageLens. Nothing was uploaded._`,
  ];
  return lines.join('\n');
}

export function reportToJson(report: Report): string {
  return JSON.stringify(report, null, 2);
}
