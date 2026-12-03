import type { Check, PageSnapshot } from '../types';

function check(
  id: string,
  label: string,
  status: Check['status'],
  detail: string,
  weight: number,
  category: Check['category'],
  selector?: string,
): Check {
  return { id, label, status, detail, weight, category, ...(selector ? { selector } : {}) };
}

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

function headingSkips(snapshot: PageSnapshot): number {
  let previous = 0;
  let skips = 0;
  for (const heading of snapshot.headings) {
    if (previous > 0 && heading.level > previous + 1) skips += 1;
    previous = heading.level;
  }
  return skips;
}

export function buildSeoChecks(snapshot: PageSnapshot): Check[] {
  const titleLength = snapshot.title.length;
  const descriptionLength = snapshot.description.length;
  const ogCount = ['og:title', 'og:description', 'og:image'].filter(
    (key) => Boolean(snapshot.social[key]),
  ).length;
  const schemaTypes = Array.from(
    new Set([
      ...snapshot.jsonLd.flatMap((block) => block.types),
      ...snapshot.schema.map((block) => block.type),
    ]),
  );
  const jsonLdError = snapshot.jsonLd.find((block) => block.error);
  const h1Selector = snapshot.headings.find((heading) => heading.level === 1)?.selector;

  return [
    check(
      'seo-title',
      'Title',
      !snapshot.title ? 'fail' : titleLength < 15 || titleLength > 60 ? 'warn' : 'pass',
      !snapshot.title
        ? 'No <title> was found.'
        : `${titleLength} characters. The usual range is 15–60.`,
      10,
      'seo',
    ),
    check(
      'seo-description',
      'Meta description',
      !snapshot.description
        ? 'fail'
        : descriptionLength < 50 || descriptionLength > 160
          ? 'warn'
          : 'pass',
      !snapshot.description
        ? 'No meta description was found.'
        : `${descriptionLength} characters. The usual range is 50–160.`,
      8,
      'seo',
    ),
    check(
      'seo-h1',
      'One main heading',
      snapshot.counts.h1 === 1 ? 'pass' : 'fail',
      snapshot.counts.h1 === 0
        ? 'No visible <h1> was found.'
        : snapshot.counts.h1 > 1
          ? `${snapshot.counts.h1} visible <h1> elements were found.`
          : 'Exactly one visible <h1>.',
      8,
      'seo',
      h1Selector,
    ),
    check(
      'seo-canonical',
      'Canonical link',
      snapshot.canonical ? 'pass' : 'warn',
      snapshot.canonical
        ? 'A canonical link is present.'
        : 'No canonical link was found; add one if this page has variants.',
      5,
      'seo',
    ),
    check(
      'seo-viewport',
      'Mobile viewport',
      /width\s*=\s*device-width/i.test(snapshot.viewport) ? 'pass' : 'warn',
      snapshot.viewport
        ? snapshot.viewport.includes('device-width')
          ? 'The viewport is set for responsive layout.'
          : 'The viewport exists but does not use width=device-width.'
        : 'No viewport meta tag was found.',
      4,
      'seo',
    ),
    check(
      'seo-lang',
      'Page language',
      snapshot.lang ? 'pass' : 'warn',
      snapshot.lang ? `The page declares lang="${snapshot.lang}".` : 'No lang attribute on <html>.',
      4,
      'seo',
    ),
    check(
      'seo-robots',
      'Indexable',
      /noindex|none/i.test(snapshot.robots) ? 'fail' : 'pass',
      snapshot.robots
        ? `Robots meta: ${snapshot.robots}.`
        : 'No noindex directive was found in the page.',
      7,
      'seo',
    ),
    check(
      'seo-open-graph',
      'Social preview tags',
      ogCount === 3 ? 'pass' : ogCount === 0 ? 'fail' : 'warn',
      `${ogCount} of 3 core Open Graph tags found (title, description, image).`,
      6,
      'seo',
    ),
    check(
      'seo-structured-data',
      'Structured data',
      jsonLdError ? 'fail' : schemaTypes.length > 0 ? 'pass' : 'warn',
      jsonLdError
        ? `JSON-LD could not be parsed: ${jsonLdError.error}`
        : schemaTypes.length > 0
          ? `Valid JSON-LD declares: ${schemaTypes.slice(0, 4).join(', ')}.`
          : 'No JSON-LD structured data was found.',
      4,
      'seo',
    ),
    check(
      'seo-internal-links',
      'Internal links',
      snapshot.counts.internalLinks >= 3
        ? 'pass'
        : snapshot.counts.internalLinks > 0
          ? 'warn'
          : 'fail',
      `${snapshot.counts.internalLinks} internal link${snapshot.counts.internalLinks === 1 ? '' : 's'} found.`,
      3,
      'seo',
    ),
  ];
}

export function buildAccessibilityChecks(snapshot: PageSnapshot): Check[] {
  const nonTracking = snapshot.counts.images - snapshot.counts.trackingPixels;
  const altCoverage = nonTracking > 0
    ? Math.round(((nonTracking - snapshot.counts.imagesMissingAlt) / nonTracking) * 100)
    : 100;
  const labeledFields = snapshot.counts.formFields - snapshot.counts.unlabeledFields;
  const labelCoverage = pct(labeledFields, snapshot.counts.formFields);
  const skips = headingSkips(snapshot);
  const titledIframes = snapshot.iframes.filter((frame) => frame.title).length;
  const untitledIframes = snapshot.iframes.length - titledIframes;
  const firstMissingAlt = snapshot.images.find(
    (image) => image.alt === null && (image.naturalWidth > 2 || image.naturalHeight > 2),
  )?.selector;
  const firstEmptyLink = snapshot.links.find((link) => !link.named)?.selector;

  return [
    check(
      'a11y-image-alt',
      'Image descriptions',
      nonTracking === 0
        ? 'na'
        : altCoverage >= 90
          ? 'pass'
          : altCoverage >= 60
            ? 'warn'
            : 'fail',
      nonTracking === 0
        ? 'No content images on this page.'
        : `${altCoverage}% of images have an alt attribute (${snapshot.counts.imagesMissingAlt} missing, ${snapshot.counts.decorativeImages} decorative).`,
      10,
      'accessibility',
      firstMissingAlt,
    ),
    check(
      'a11y-form-labels',
      'Form labels',
      snapshot.counts.formFields === 0
        ? 'na'
        : snapshot.counts.unlabeledFields === 0
          ? 'pass'
          : labelCoverage >= 50
            ? 'warn'
            : 'fail',
      snapshot.counts.formFields === 0
        ? 'No form fields on this page.'
        : `${labeledFields} of ${snapshot.counts.formFields} field${
            snapshot.counts.formFields === 1 ? '' : 's'
          } ${labeledFields === 1 ? 'has' : 'have'} a label (${
            snapshot.counts.unlabeledFields
          } missing).`,
      10,
      'accessibility',
    ),
    check(
      'a11y-link-names',
      'Link text',
      snapshot.counts.links === 0
        ? 'na'
        : snapshot.counts.emptyLinks === 0
          ? 'pass'
          : snapshot.counts.emptyLinks <= 2
            ? 'warn'
            : 'fail',
      `${snapshot.counts.emptyLinks} of ${snapshot.counts.links} link${
        snapshot.counts.links === 1 ? '' : 's'
      } ${snapshot.counts.emptyLinks === 1 ? 'has' : 'have'} no readable name.`,
      8,
      'accessibility',
      firstEmptyLink,
    ),
    check(
      'a11y-button-names',
      'Button names',
      snapshot.counts.buttons === 0
        ? 'na'
        : snapshot.counts.emptyButtons === 0
          ? 'pass'
          : snapshot.counts.emptyButtons <= 1
            ? 'warn'
            : 'fail',
      snapshot.counts.buttons === 0
        ? 'No buttons on this page.'
        : `${snapshot.counts.emptyButtons} of ${snapshot.counts.buttons} button${
            snapshot.counts.buttons === 1 ? '' : 's'
          } ${snapshot.counts.emptyButtons === 1 ? 'has' : 'have'} no readable name.`,
      4,
      'accessibility',
    ),
    check(
      'a11y-heading-order',
      'Heading order',
      skips === 0 ? 'pass' : skips === 1 ? 'warn' : 'fail',
      skips === 0
        ? 'No skipped heading levels were found.'
        : `${skips} skipped heading level${skips === 1 ? '' : 's'} detected.`,
      6,
      'accessibility',
    ),
    check(
      'a11y-iframe-titles',
      'Frame titles',
      snapshot.iframes.length === 0
        ? 'na'
        : untitledIframes === 0
          ? 'pass'
          : untitledIframes === 1
            ? 'warn'
            : 'fail',
      snapshot.iframes.length === 0
        ? 'No iframes on this page.'
        : `${titledIframes} of ${snapshot.iframes.length} iframe${
            snapshot.iframes.length === 1 ? '' : 's'
          } ${titledIframes === 1 ? 'has' : 'have'} a title.`,
      5,
      'accessibility',
    ),
    check(
      'a11y-tabindex',
      'Tab order',
      snapshot.counts.positiveTabindex === 0 ? 'pass' : 'fail',
      snapshot.counts.positiveTabindex === 0
        ? 'No positive tabindex values found.'
        : `${snapshot.counts.positiveTabindex} element${
            snapshot.counts.positiveTabindex === 1 ? '' : 's'
          } use${snapshot.counts.positiveTabindex === 1 ? 's' : ''} a positive tabindex.`,
      3,
      'accessibility',
    ),
    check(
      'a11y-duplicate-ids',
      'Unique IDs',
      snapshot.counts.duplicateIds === 0
        ? 'pass'
        : snapshot.counts.duplicateIds <= 2
          ? 'warn'
          : 'fail',
      snapshot.counts.duplicateIds === 0
        ? 'No duplicate element IDs found.'
        : `${snapshot.counts.duplicateIds} duplicate ID value${
            snapshot.counts.duplicateIds === 1 ? '' : 's'
          } found.`,
      4,
      'accessibility',
    ),
    check(
      'a11y-video-captions',
      'Video captions',
      snapshot.counts.videos === 0
        ? 'na'
        : snapshot.counts.videosWithoutCaptions === 0
          ? 'pass'
          : snapshot.counts.videosWithoutCaptions === 1
            ? 'warn'
            : 'fail',
      snapshot.counts.videos === 0
        ? 'No videos on this page.'
        : `${snapshot.counts.videosWithoutCaptions} of ${snapshot.counts.videos} video${
            snapshot.counts.videos === 1 ? '' : 's'
          } ${snapshot.counts.videosWithoutCaptions === 1 ? 'has' : 'have'} no captions track.`,
      3,
      'accessibility',
    ),
  ];
}

export function buildTechnicalChecks(snapshot: PageSnapshot): Check[] {
  const weightMB = snapshot.performance.transferBytes / (1024 * 1024);
  const htmlKB = snapshot.htmlBytes / 1024;
  const scriptHosts = snapshot.thirdPartyScriptHosts.length;

  return [
    check(
      'tech-https',
      'HTTPS',
      snapshot.protocol === 'https' ? 'pass' : 'fail',
      snapshot.protocol === 'https'
        ? 'The page is served over HTTPS.'
        : `The page is served over ${snapshot.protocol || 'an unknown protocol'}.`,
      10,
      'technical',
    ),
    check(
      'tech-mixed-content',
      'Mixed content',
      snapshot.protocol !== 'https'
        ? 'na'
        : snapshot.mixedContent.length === 0
          ? 'pass'
          : 'fail',
      snapshot.protocol !== 'https'
        ? 'Not applicable outside HTTPS.'
        : snapshot.mixedContent.length === 0
          ? 'No HTTP subresources found on this HTTPS page.'
          : `${snapshot.mixedContent.length} HTTP subresource${snapshot.mixedContent.length === 1 ? '' : 's'} found.`,
      8,
      'technical',
    ),
    check(
      'tech-dom-size',
      'DOM size',
      snapshot.counts.domNodes < 1500
        ? 'pass'
        : snapshot.counts.domNodes <= 3000
          ? 'warn'
          : 'fail',
      `${snapshot.counts.domNodes.toLocaleString()} DOM elements. Under 1,500 is comfortable.`,
      8,
      'technical',
    ),
    check(
      'tech-html-size',
      'HTML size',
      htmlKB < 500 ? 'pass' : htmlKB <= 1024 ? 'warn' : 'fail',
      `${Math.round(htmlKB).toLocaleString()} KB of HTML.`,
      5,
      'technical',
    ),
    check(
      'tech-third-party-scripts',
      'Third-party scripts',
      scriptHosts <= 10 ? 'pass' : scriptHosts <= 20 ? 'warn' : 'fail',
      `${scriptHosts} external script host${scriptHosts === 1 ? '' : 's'}.`,
      6,
      'technical',
    ),
    check(
      'tech-blocking-scripts',
      'Render-blocking scripts',
      snapshot.counts.blockingScripts === 0
        ? 'pass'
        : snapshot.counts.blockingScripts <= 2
          ? 'warn'
          : 'fail',
      `${snapshot.counts.blockingScripts} parser-blocking script${snapshot.counts.blockingScripts === 1 ? '' : 's'} in <head>.`,
      6,
      'technical',
    ),
    check(
      'tech-page-weight',
      'Page size',
      !snapshot.performance.reported
        ? 'na'
        : weightMB < 2.5
          ? 'pass'
          : weightMB <= 5
            ? 'warn'
            : 'fail',
      snapshot.performance.reported
        ? `${weightMB.toFixed(1)} MB reported by the browser. Cross-origin bytes may be incomplete.`
        : 'The browser did not expose transfer sizes for this page.',
      5,
      'technical',
    ),
    check(
      'tech-charset',
      'Character encoding',
      snapshot.charset ? 'pass' : 'warn',
      snapshot.charset ? `Declared as ${snapshot.charset}.` : 'No character encoding was declared.',
      4,
      'technical',
    ),
    check(
      'tech-favicon',
      'Site icon',
      snapshot.favicon ? 'pass' : 'warn',
      snapshot.favicon ? 'A favicon link is present.' : 'No favicon link was found.',
      3,
      'technical',
    ),
    check(
      'tech-insecure-forms',
      'Secure forms',
      snapshot.insecureForms === 0 ? 'pass' : 'fail',
      snapshot.insecureForms === 0
        ? 'No forms post over plain HTTP.'
        : `${snapshot.insecureForms} form(s) post over plain HTTP.`,
      5,
      'technical',
    ),
    check(
      'tech-noopener',
      'New-tab safety',
      snapshot.counts.targetBlankUnsafe === 0
        ? 'pass'
        : snapshot.counts.targetBlankUnsafe <= 2
          ? 'warn'
          : 'fail',
      snapshot.counts.targetBlankUnsafe === 0
        ? 'No target="_blank" links are missing rel="noopener".'
        : `${snapshot.counts.targetBlankUnsafe} target="_blank" link${
            snapshot.counts.targetBlankUnsafe === 1 ? '' : 's'
          } ${snapshot.counts.targetBlankUnsafe === 1 ? 'lacks' : 'lack'} rel="noopener" or "noreferrer".`,
      3,
      'technical',
    ),
    check(
      'tech-canonical-protocol',
      'Canonical link is secure',
      !snapshot.canonical || snapshot.protocol !== 'https'
        ? 'na'
        : /^https:/i.test(snapshot.canonical)
          ? 'pass'
          : 'warn',
      snapshot.canonical
        ? /^https:/i.test(snapshot.canonical)
          ? 'The canonical URL is HTTPS.'
          : 'The canonical URL is not HTTPS.'
        : 'No canonical URL to check.',
      2,
      'technical',
    ),
  ];
}

export function buildAllChecks(snapshot: PageSnapshot): Check[] {
  return [
    ...buildSeoChecks(snapshot),
    ...buildAccessibilityChecks(snapshot),
    ...buildTechnicalChecks(snapshot),
  ];
}
