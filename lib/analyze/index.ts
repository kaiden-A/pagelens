import { REPORT_VERSION } from '../constants';
import type { Check, PageSnapshot, Report, SelectionSummary } from '../types';
import { buildAllChecks } from './checks';
import { scoreChecks, topIssues } from './score';
import { summarize } from './summary';

export interface BuildReportOptions {
  id: string;
  tabId: number;
  summarySentences?: number;
}

function countHeadingSkips(snapshot: PageSnapshot): number {
  let previous = 0;
  let skips = 0;
  for (const heading of snapshot.headings) {
    if (previous > 0 && heading.level > previous + 1) skips += 1;
    previous = heading.level;
  }
  return skips;
}

export function buildReport(snapshot: PageSnapshot, options: BuildReportOptions): Report {
  const checks: Check[] = buildAllChecks(snapshot);
  const score = scoreChecks(checks);
  const summary = summarize(snapshot.mainText, {
    sentences: options.summarySentences ?? 4,
    lang: snapshot.lang,
  });

  const schemaTypes = Array.from(
    new Set([
      ...snapshot.jsonLd.flatMap((block) => block.types),
      ...snapshot.schema.map((block) => block.type),
    ]),
  );
  const nonTrackingImages = snapshot.counts.images - snapshot.counts.trackingPixels;
  const altCoverage =
    nonTrackingImages > 0
      ? Math.round(
          ((nonTrackingImages - snapshot.counts.imagesMissingAlt) / nonTrackingImages) * 100,
        )
      : 100;
  const selection: SelectionSummary | null = snapshot.selection
    ? (() => {
        const selected = summarize(snapshot.selection, {
          sentences: 2,
          lang: snapshot.lang,
        });
        return {
          text: snapshot.selection,
          words: selected.wordCount,
          chars: snapshot.selection.length,
          readingTimeMin: selected.readingTimeMin,
          sentences: selected.sentences,
          keywords: selected.keywords.slice(0, 8),
        };
      })()
    : null;

  return {
    version: REPORT_VERSION,
    id: options.id,
    tabId: options.tabId,
    scannedAt: Date.now(),
    url: snapshot.url,
    origin: snapshot.origin,
    host: snapshot.host,
    protocol: snapshot.protocol,
    title: snapshot.title || 'Untitled page',
    description: snapshot.description,
    lang: snapshot.lang,
    siteName: snapshot.siteName,
    author: snapshot.author,
    publishedTime: snapshot.publishedTime,
    modifiedTime: snapshot.modifiedTime,
    ogType: snapshot.ogType,
    generator: snapshot.generator,
    favicon: snapshot.favicon,
    score,
    summary,
    identity: {
      siteName: snapshot.siteName,
      author: snapshot.author,
      publishedTime: snapshot.publishedTime,
      modifiedTime: snapshot.modifiedTime,
      type: snapshot.ogType,
      generator: snapshot.generator,
      schemaTypes,
    },
    checks,
    topIssues: topIssues(checks, 5),
    seo: {
      title: snapshot.title,
      titleLength: snapshot.title.length,
      description: snapshot.description,
      descriptionLength: snapshot.description.length,
      canonical: snapshot.canonical,
      robots: snapshot.robots,
      viewport: snapshot.viewport,
      lang: snapshot.lang,
      hreflang: snapshot.hreflang,
      social: snapshot.social,
      schemaTypes,
      schema: snapshot.schema,
      jsonLdErrors: snapshot.jsonLd
        .map((block) => block.error)
        .filter((error): error is string => Boolean(error)),
      checks: checks.filter((check) => check.category === 'seo'),
    },
    content: {
      headings: snapshot.headings,
      stats: {
        words: summary.wordCount,
        chars: summary.charCount,
        sentences: summary.sentenceCount,
        paragraphs: snapshot.paragraphCount,
        lists: snapshot.listCount,
        tables: snapshot.tableCount,
        codeBlocks: snapshot.codeBlockCount,
        readingTimeMin: summary.readingTimeMin,
      },
      readability: summary.readability,
      keywords: summary.keywords,
      phrases: summary.phrases,
      note: summary.note,
    },
    links: {
      total: snapshot.counts.links,
      internal: snapshot.counts.internalLinks,
      external: snapshot.counts.externalLinks,
      nofollow: snapshot.counts.nofollowLinks,
      empty: snapshot.counts.emptyLinks,
      hash: snapshot.counts.hashLinks,
      mail: snapshot.counts.mailLinks,
      tel: snapshot.counts.telLinks,
      javascript: snapshot.counts.javascriptLinks,
      uniqueDomains: snapshot.externalDomains.length,
      domains: snapshot.externalDomains,
      items: snapshot.links,
    },
    media: {
      images: {
        total: snapshot.counts.images,
        missingAlt: snapshot.counts.imagesMissingAlt,
        decorative: snapshot.counts.decorativeImages,
        lazy: snapshot.counts.lazyImages,
        trackingPixels: snapshot.counts.trackingPixels,
        formats: snapshot.imageFormats,
        items: snapshot.images,
      },
      iframes: snapshot.iframes,
      videos: snapshot.videos,
      fonts: snapshot.fonts,
    },
    accessibility: {
      altCoverage,
      labeledFields: snapshot.counts.formFields - snapshot.counts.unlabeledFields,
      unlabeledFields: snapshot.counts.unlabeledFields,
      emptyLinks: snapshot.counts.emptyLinks,
      totalLinks: snapshot.counts.links,
      iframeTitles: snapshot.iframes.filter((frame) => frame.title).length,
      totalIframes: snapshot.iframes.length,
      headingSkips: countHeadingSkips(snapshot),
      duplicateIds: snapshot.counts.duplicateIds,
      positiveTabindex: snapshot.counts.positiveTabindex,
      targetBlankUnsafe: snapshot.counts.targetBlankUnsafe,
      videosWithoutCaptions: snapshot.counts.videosWithoutCaptions,
      checks: checks.filter((check) => check.category === 'accessibility'),
    },
    technical: {
      https: snapshot.protocol === 'https',
      mixedContent: snapshot.mixedContent,
      insecureForms: snapshot.insecureForms,
      forms: snapshot.forms,
      domNodes: snapshot.counts.domNodes,
      htmlBytes: snapshot.htmlBytes,
      pageWeightBytes: snapshot.performance.transferBytes,
      contentType: snapshot.contentType,
      charset: snapshot.charset,
      compatMode: snapshot.compatMode,
      dir: snapshot.dir,
      queryParamCount: snapshot.queryParamCount,
      themeColor: snapshot.themeColor,
      timings: snapshot.performance,
      resources: snapshot.resources,
      scripts: snapshot.scripts,
      blockingScripts: snapshot.counts.blockingScripts,
      inlineScripts: snapshot.counts.inlineScripts,
      stylesheets: snapshot.stylesheets,
      thirdPartyScriptHosts: snapshot.thirdPartyScriptHosts,
      technologies: snapshot.technologies,
      trackers: snapshot.trackers,
      cookies: snapshot.cookies,
      localStorageKeys: snapshot.localStorageKeys,
      sessionStorageKeys: snapshot.sessionStorageKeys,
      metaTable: snapshot.meta,
      schemaRaw: snapshot.jsonLd,
      checks: checks.filter((check) => check.category === 'technical'),
    },
    selection,
    truncation: snapshot.truncation,
  };
}
