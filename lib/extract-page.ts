import type {
  DomainCount,
  FormField,
  FormInfo,
  HeadingItem,
  HreflangItem,
  IframeItem,
  ImageItem,
  JsonLdBlock,
  LinkItem,
  MetaEntry,
  MixedContentItem,
  PageCounts,
  PageSnapshot,
  PerformanceInfo,
  ResourceGroup,
  SchemaBlock,
  SchemaFact,
  ScriptItem,
  StylesheetItem,
  Technology,
  Tracker,
  VideoItem,
} from './types';

export interface ExtractionConfig {
  maxText?: number;
  maxLinks?: number;
  maxImages?: number;
  maxHeadings?: number;
  maxMeta?: number;
  selection?: string;
}

/**
 * This function is serialized by chrome.scripting.executeScript and runs in the
 * page's isolated world. It MUST NOT reference anything outside its own body:
 * no imports, no module constants, no closures. Keep all helpers inside.
 */
export function extractPageSnapshot(config: ExtractionConfig = {}): PageSnapshot {
  const cfg = {
    maxText: 120_000,
    maxLinks: 600,
    maxImages: 300,
    maxHeadings: 200,
    maxMeta: 120,
    selection: '',
    ...config,
  };

  const doc = document;
  const loc = window.location;
  const truncation: string[] = [];
  const pageHost = loc.hostname.toLowerCase().replace(/^www\./, '');

  const norm = (value: string | null | undefined): string =>
    (value ?? '').replace(/\s+/g, ' ').trim();

  const clip = (value: string, max: number): string =>
    value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;

  const absolute = (raw: string): string => {
    if (!raw) return '';
    try {
      return new URL(raw, loc.href).href;
    } catch {
      return raw;
    }
  };

  const hostOf = (url: string): string => {
    try {
      return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
    } catch {
      return '';
    }
  };

  const escapeSelector = (value: string): string => {
    try {
      if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
        return CSS.escape(value);
      }
    } catch {
      // Fall through to the conservative replacement.
    }
    return value.replace(/[^a-zA-Z0-9_-]/g, '\\$&');
  };

  const selectorFor = (el: Element): string => {
    try {
      if (el.id && doc.querySelectorAll(`#${escapeSelector(el.id)}`).length === 1) {
        return `#${escapeSelector(el.id)}`;
      }
      const parts: string[] = [];
      let node: Element | null = el;
      while (node && node !== doc.body && parts.length < 7) {
        let part = node.tagName.toLowerCase();
        const parent: Element | null = node.parentElement;
        if (parent) {
          const sameTag = Array.from(parent.children).filter(
            (child) => child.tagName === node?.tagName,
          );
          if (sameTag.length > 1) {
            part += `:nth-of-type(${sameTag.indexOf(node) + 1})`;
          }
        }
        parts.unshift(part);
        const candidate = parts.join(' > ');
        if (doc.querySelectorAll(candidate).length === 1) return candidate;
        node = parent;
      }
      return parts.join(' > ');
    } catch {
      return '';
    }
  };

  const hasRects = (el: Element): boolean => {
    try {
      return el.getClientRects().length > 0;
    } catch {
      return false;
    }
  };

  const metaElements = Array.from(doc.querySelectorAll('meta'));
  const metaMap = new Map<string, string>();
  const metaTable: MetaEntry[] = [];

  for (const meta of metaElements) {
    const key = norm(
      meta.getAttribute('name') ||
        meta.getAttribute('property') ||
        meta.getAttribute('http-equiv'),
    ).toLowerCase();
    const content = norm(meta.getAttribute('content'));
    if (!key || !content) continue;
    metaMap.set(key, content);
    if (metaTable.length < cfg.maxMeta) {
      metaTable.push({ key, value: clip(content, 600) });
    }
  }
  if (metaElements.length > cfg.maxMeta) {
    truncation.push(`Meta tags were capped at ${cfg.maxMeta}.`);
  }

  const social: Record<string, string> = {};
  for (const [key, value] of metaMap) {
    if (key.startsWith('og:') || key.startsWith('twitter:')) {
      social[key] = clip(value, 1000);
    }
  }

  const linkRels = Array.from(doc.querySelectorAll('link[href]'));
  const relHref = (rel: string): string => {
    const found = linkRels.find((link) =>
      (link.getAttribute('rel') || '').toLowerCase().split(/\s+/).includes(rel),
    );
    if (!found) return '';
    return absolute(found.getAttribute('href') || '');
  };

  const canonical = relHref('canonical');
  const favicon = relHref('icon') || relHref('shortcut') || relHref('apple-touch-icon');

  const hreflang: HreflangItem[] = [];
  for (const link of linkRels) {
    const rel = (link.getAttribute('rel') || '').toLowerCase();
    const lang = link.getAttribute('hreflang');
    if (rel.includes('alternate') && lang && hreflang.length < 50) {
      hreflang.push({ lang, href: absolute(link.getAttribute('href') || '') });
    }
  }
  if (linkRels.filter((link) => link.hasAttribute('hreflang')).length > 50) {
    truncation.push('Hreflang alternates were capped at 50.');
  }

  const headings: HeadingItem[] = [];
  let h1Count = 0;
  let headingTotal = 0;
  const headingEls = Array.from(doc.querySelectorAll('h1, h2, h3, h4, h5, h6'));
  for (const heading of headingEls) {
    const level = Number(heading.tagName.slice(1));
    if (level === 1 && hasRects(heading)) h1Count += 1;
    if (!hasRects(heading)) continue;
    const text = norm(heading.textContent);
    if (!text) continue;
    headingTotal += 1;
    if (headings.length < cfg.maxHeadings) {
      headings.push({ level, text: clip(text, 240), selector: selectorFor(heading) });
    }
  }
  if (headingTotal > cfg.maxHeadings) {
    truncation.push(`Headings were capped at ${cfg.maxHeadings}.`);
  }

  const counts: PageCounts = {
    links: 0,
    internalLinks: 0,
    externalLinks: 0,
    nofollowLinks: 0,
    emptyLinks: 0,
    hashLinks: 0,
    mailLinks: 0,
    telLinks: 0,
    javascriptLinks: 0,
    images: 0,
    imagesMissingAlt: 0,
    decorativeImages: 0,
    lazyImages: 0,
    trackingPixels: 0,
    iframes: 0,
    videos: 0,
    videosWithoutCaptions: 0,
    forms: 0,
    formFields: 0,
    unlabeledFields: 0,
    passwordFields: 0,
    buttons: 0,
    emptyButtons: 0,
    headings: headingTotal,
    h1: h1Count,
    duplicateIds: 0,
    positiveTabindex: 0,
    targetBlank: 0,
    targetBlankUnsafe: 0,
    scripts: 0,
    inlineScripts: 0,
    blockingScripts: 0,
    stylesheets: 0,
    inlineStyles: 0,
    domNodes: doc.getElementsByTagName('*').length,
  };

  const anchors = Array.from(doc.querySelectorAll('a[href]'));
  const links: LinkItem[] = [];
  const externalHosts = new Map<string, number>();

  for (const anchor of anchors) {
    if (!hasRects(anchor)) continue;
    const raw = anchor.getAttribute('href') || '';
    const href = absolute(raw);
    const host = hostOf(href);
    const rel = (anchor.getAttribute('rel') || '')
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    const target = (anchor.getAttribute('target') || '').toLowerCase();
    const aria = norm(anchor.getAttribute('aria-label'));
    const imgAlt = norm(
      Array.from(anchor.querySelectorAll('img[alt]'))
        .map((img) => img.getAttribute('alt'))
        .join(' '),
    );
    const text = norm((anchor as HTMLElement).innerText || anchor.textContent);
    const named = Boolean(text || aria || imgAlt);
    const isHash = raw.startsWith('#');
    const isMail = raw.toLowerCase().startsWith('mailto:');
    const isTel = raw.toLowerCase().startsWith('tel:');
    const isJs = raw.toLowerCase().startsWith('javascript:');
    const isExternal = Boolean(host && host !== pageHost && /^https?:/i.test(href));

    counts.links += 1;
    if (isHash) counts.hashLinks += 1;
    if (isMail) counts.mailLinks += 1;
    if (isTel) counts.telLinks += 1;
    if (isJs) counts.javascriptLinks += 1;
    if (rel.includes('nofollow')) counts.nofollowLinks += 1;
    if (target === '_blank') counts.targetBlank += 1;
    if (target === '_blank' && !rel.includes('noopener') && !rel.includes('noreferrer')) {
      counts.targetBlankUnsafe += 1;
    }
    if (!named) counts.emptyLinks += 1;
    if (isExternal) {
      counts.externalLinks += 1;
      externalHosts.set(host, (externalHosts.get(host) ?? 0) + 1);
    } else if (!isHash && !isMail && !isTel && !isJs) {
      counts.internalLinks += 1;
    }

    if (links.length < cfg.maxLinks) {
      links.push({
        href: clip(href, 2000),
        text: clip(text || aria || imgAlt || '(unnamed link)', 240),
        host,
        external: isExternal,
        rel,
        target,
        selector: !named && links.length < 120 ? selectorFor(anchor) : '',
        kind: isHash
          ? 'hash'
          : isMail
            ? 'mailto'
            : isTel
              ? 'tel'
              : isJs
                ? 'other'
                : isExternal
                  ? 'external'
                  : 'internal',
        named,
        nofollow: rel.includes('nofollow'),
      });
    }
  }
  if (counts.links > cfg.maxLinks) {
    truncation.push(`Link details were capped at ${cfg.maxLinks}; counts are complete.`);
  }

  const images: ImageItem[] = [];
  const imageFormats = new Map<string, number>();

  for (const img of Array.from(doc.querySelectorAll('img'))) {
    counts.images += 1;
    const altAttr = img.getAttribute('alt');
    const src = absolute(img.currentSrc || img.getAttribute('src') || '');
    const naturalWidth = img.naturalWidth || 0;
    const naturalHeight = img.naturalHeight || 0;
    const tracking =
      naturalWidth > 0 && naturalHeight > 0 && naturalWidth <= 2 && naturalHeight <= 2;
    const decorative = altAttr === '';

    if (tracking) {
      counts.trackingPixels += 1;
    } else if (altAttr === null) {
      counts.imagesMissingAlt += 1;
    }
    if (decorative) counts.decorativeImages += 1;
    if ((img.getAttribute('loading') || '').toLowerCase() === 'lazy') {
      counts.lazyImages += 1;
    }

    let format = 'other';
    try {
      const ext = new URL(src).pathname.split('.').pop()?.toLowerCase() || '';
      if (['jpg', 'jpeg'].includes(ext)) format = 'jpg';
      else if (ext === 'png') format = 'png';
      else if (ext === 'webp') format = 'webp';
      else if (ext === 'avif') format = 'avif';
      else if (ext === 'gif') format = 'gif';
      else if (ext === 'svg') format = 'svg';
      else if (src.startsWith('data:')) format = 'inline';
    } catch {
      format = 'other';
    }
    imageFormats.set(format, (imageFormats.get(format) ?? 0) + 1);

    if (images.length < cfg.maxImages) {
      images.push({
        src: clip(src, 2000),
        alt: altAttr === null ? null : clip(altAttr, 300),
        width: Number(img.getAttribute('width')) || 0,
        height: Number(img.getAttribute('height')) || 0,
        naturalWidth,
        naturalHeight,
        loading: (img.getAttribute('loading') || '').toLowerCase(),
        srcset: Boolean(img.getAttribute('srcset')),
        format,
        decorative,
        visible: hasRects(img),
        selector:
          altAttr === null && !tracking && images.length < 100 ? selectorFor(img) : '',
      });
    }
  }
  if (counts.images > cfg.maxImages) {
    truncation.push(`Image details were capped at ${cfg.maxImages}; counts are complete.`);
  }
  const imageFormatsList: DomainCount[] = Array.from(imageFormats.entries())
    .map(([domain, count]) => ({ domain, count }))
    .sort((a, b) => b.count - a.count);

  const iframes: IframeItem[] = [];
  for (const frame of Array.from(doc.querySelectorAll('iframe'))) {
    counts.iframes += 1;
    const src = absolute(frame.getAttribute('src') || '');
    if (iframes.length < 60) {
      iframes.push({
        src: clip(src, 1000),
        host: hostOf(src),
        title: clip(norm(frame.getAttribute('title')), 200),
        sandbox: frame.getAttribute('sandbox') || '',
        loading: (frame.getAttribute('loading') || '').toLowerCase(),
        selector: selectorFor(frame),
      });
    }
  }

  const videos: VideoItem[] = [];
  for (const video of Array.from(doc.querySelectorAll('video'))) {
    counts.videos += 1;
    const captions = Array.from(video.querySelectorAll('track')).some((track) => {
      const kind = (track.getAttribute('kind') || '').toLowerCase();
      return kind === 'captions' || kind === 'subtitles';
    });
    if (!captions) counts.videosWithoutCaptions += 1;
    if (videos.length < 40) {
      const src = absolute(video.currentSrc || video.getAttribute('src') || '');
      videos.push({
        src: clip(src, 1000),
        poster: clip(absolute(video.getAttribute('poster') || ''), 1000),
        captions,
        autoplay: video.autoplay || video.hasAttribute('autoplay'),
        controls: video.controls || video.hasAttribute('controls'),
        selector: selectorFor(video),
      });
    }
  }

  const forms: FormInfo[] = [];
  let passwordFields = 0;
  let insecureFormCount = 0;
  for (const form of Array.from(doc.querySelectorAll('form'))) {
    counts.forms += 1;
    const action = absolute(form.getAttribute('action') || loc.href);
    const method = (form.getAttribute('method') || 'get').toLowerCase();
    const formInsecure = /^https:/.test(loc.href) && /^http:/.test(action);
    if (formInsecure) insecureFormCount += 1;
    const fields: FormField[] = [];
    const controls = Array.from(
      form.querySelectorAll('input, select, textarea'),
    ) as HTMLInputElement[];

    for (const field of controls) {
      const type = (field.getAttribute('type') || field.tagName).toLowerCase();
      if (['hidden', 'submit', 'reset', 'button', 'image'].includes(type)) continue;
      counts.formFields += 1;
      if (type === 'password') passwordFields += 1;

      const labelText = norm(
        Array.from(field.labels ?? [])
          .map((label) => label.innerText)
          .join(' '),
      );
      const ariaLabel = norm(field.getAttribute('aria-label'));
      const ariaLabelledBy = norm(field.getAttribute('aria-labelledby'));
      const title = norm(field.getAttribute('title'));
      const labelledByText = ariaLabelledBy
        ? norm(
            ariaLabelledBy
              .split(/\s+/)
              .map((id) => doc.getElementById(id)?.innerText || '')
              .join(' '),
          )
        : '';
      const wrapped = norm(field.closest('label')?.innerText || '');
      const label = labelText || ariaLabel || labelledByText || wrapped || title;
      const labeled = Boolean(label);
      if (!labeled) counts.unlabeledFields += 1;

      if (fields.length < 60) {
        fields.push({
          type,
          name: clip(field.getAttribute('name') || '', 80),
          label: clip(label, 120),
          labeled,
          placeholderOnly: !labeled && Boolean(field.getAttribute('placeholder')),
          autocomplete: clip(field.getAttribute('autocomplete') || '', 80),
        });
      }
    }

    if (forms.length < 30) {
      forms.push({
        action: clip(action, 1000),
        method,
        fields,
        insecure: formInsecure,
        selector: selectorFor(form),
      });
    }
  }
  counts.passwordFields = passwordFields;

  let buttonTotal = 0;
  let emptyButtons = 0;
  for (const button of Array.from(
    doc.querySelectorAll('button, input[type="button"], input[type="submit"]'),
  )) {
    buttonTotal += 1;
    const label = norm(
      button.textContent ||
        (button as HTMLInputElement).value ||
        button.getAttribute('aria-label') ||
        button.getAttribute('title'),
    );
    if (!label) emptyButtons += 1;
  }
  counts.buttons = buttonTotal;
  counts.emptyButtons = emptyButtons;

  let positiveTabindex = 0;
  for (const el of Array.from(doc.querySelectorAll('[tabindex]'))) {
    const index = Number(el.getAttribute('tabindex'));
    if (Number.isFinite(index) && index > 0) positiveTabindex += 1;
  }
  counts.positiveTabindex = positiveTabindex;

  const idCounts = new Map<string, number>();
  for (const el of Array.from(doc.querySelectorAll('[id]'))) {
    const id = el.id;
    if (!id) continue;
    idCounts.set(id, (idCounts.get(id) ?? 0) + 1);
  }
  counts.duplicateIds = Array.from(idCounts.values()).filter((count) => count > 1).length;

  const scripts: ScriptItem[] = [];
  const scriptHosts = new Map<string, number>();
  let blockingScripts = 0;
  let inlineScripts = 0;
  const allScripts = Array.from(doc.querySelectorAll('script'));
  for (const script of allScripts) {
    const src = script.getAttribute('src') || '';
    const absoluteSrc = absolute(src);
    const host = hostOf(absoluteSrc);
    const external = Boolean(src) && host !== pageHost && /^https?:/i.test(absoluteSrc);
    const isInline = !src;
    const type = (script.getAttribute('type') || '').toLowerCase();
    const isData = type.includes('json') || type.includes('ld+json');
    const isModule = type === 'module';
    const async = script.hasAttribute('async');
    const defer = script.hasAttribute('defer');
    const inHead = Boolean(script.closest('head'));

    if (isData) continue;

    counts.scripts += 1;
    if (isInline) inlineScripts += 1;
    if (inHead && !async && !defer && !isModule) blockingScripts += 1;
    if (external) {
      scriptHosts.set(host, (scriptHosts.get(host) ?? 0) + 1);
    }

    if (scripts.length < 200) {
      scripts.push({
        src: clip(absoluteSrc, 1000),
        host,
        external,
        inline: isInline,
        async,
        defer,
        module: isModule,
        integrity: Boolean(script.getAttribute('integrity')),
        inHead,
        selector: '',
      });
    }
  }
  counts.inlineScripts = inlineScripts;
  counts.blockingScripts = blockingScripts;

  const stylesheets: StylesheetItem[] = [];
  for (const link of Array.from(doc.querySelectorAll('link[rel~="stylesheet"]'))) {
    counts.stylesheets += 1;
    if (stylesheets.length < 80) {
      const href = absolute(link.getAttribute('href') || '');
      stylesheets.push({
        href: clip(href, 1000),
        host: hostOf(href),
        external: hostOf(href) !== pageHost,
        media: clip(link.getAttribute('media') || '', 80),
      });
    }
  }
  counts.inlineStyles = doc.querySelectorAll('style').length;

  let fonts: PageSnapshot['fonts'] = [];
  try {
    fonts = Array.from(doc.fonts)
      .slice(0, 40)
      .map((font) => ({
        family: clip(font.family, 120),
        weight: font.weight,
        style: font.style,
        status: font.status,
      }));
  } catch {
    fonts = [];
  }

  const jsonLd: JsonLdBlock[] = [];
  const schema: SchemaBlock[] = [];
  const schemaOps = Array.from(
    doc.querySelectorAll('script[type="application/ld+json"]'),
  ).slice(0, 20);

  type JsonObject = Record<string, unknown>;
  const isObject = (value: unknown): value is JsonObject =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

  const collectTypes = (value: unknown, out: Set<string>, depth = 0): void => {
    if (depth > 8 || value === null || value === undefined) return;
    if (Array.isArray(value)) {
      for (const item of value) collectTypes(item, out, depth + 1);
      return;
    }
    if (!isObject(value)) return;
    const type = value['@type'];
    if (typeof type === 'string') out.add(type);
    if (Array.isArray(type)) {
      for (const item of type) if (typeof item === 'string') out.add(item);
    }
    if ('@graph' in value) collectTypes(value['@graph'], out, depth + 1);
  };

  const flattenJson = (value: unknown, out: JsonObject[], depth = 0): void => {
    if (depth > 8 || value === null || value === undefined) return;
    if (Array.isArray(value)) {
      for (const item of value) flattenJson(item, out, depth + 1);
      return;
    }
    if (!isObject(value)) return;
    out.push(value);
    if ('@graph' in value) flattenJson(value['@graph'], out, depth + 1);
    if ('mainEntity' in value) flattenJson(value['mainEntity'], out, depth + 1);
    if ('itemListElement' in value) flattenJson(value['itemListElement'], out, depth + 1);
  };

  const asText = (value: unknown): string => {
    if (typeof value === 'string') return clip(norm(value), 300);
    if (typeof value === 'number') return String(value);
    if (Array.isArray(value)) {
      return clip(
        value
          .map((item) => asText(item))
          .filter(Boolean)
          .join(', '),
        300,
      );
    }
    if (isObject(value)) {
      const name = value.name ?? value['@id'] ?? value.url;
      if (typeof name === 'string') return clip(norm(name), 300);
    }
    return '';
  };

  const typeMatches = (obj: JsonObject, type: string): boolean => {
    const declared = obj['@type'];
    if (typeof declared === 'string') return declared === type;
    if (Array.isArray(declared)) return declared.includes(type);
    return false;
  };

  for (const block of schemaOps) {
    const raw = clip(block.textContent || '', 15_000);
    const types: string[] = [];
    let error = '';
    let data: unknown = null;
    try {
      data = JSON.parse(block.textContent || '');
      const set = new Set<string>();
      collectTypes(data, set);
      types.push(...set);
    } catch (parseError) {
      error =
        parseError instanceof Error
          ? clip(parseError.message, 160)
          : 'Invalid JSON-LD';
    }

    jsonLd.push({ raw, types, error });

    if (data === null) continue;
    const objects: JsonObject[] = [];
    flattenJson(data, objects);

    const article = objects.find(
      (obj) =>
        typeMatches(obj, 'Article') ||
        typeMatches(obj, 'NewsArticle') ||
        typeMatches(obj, 'BlogPosting'),
    );
    if (article) {
      const facts: SchemaFact[] = [];
      const headline = asText(article.headline ?? article.name);
      if (headline) facts.push({ label: 'Headline', value: headline });
      const author = asText(article.author);
      if (author) facts.push({ label: 'Author', value: author });
      const published = asText(article.datePublished);
      if (published) facts.push({ label: 'Published', value: published });
      const modified = asText(article.dateModified);
      if (modified) facts.push({ label: 'Modified', value: modified });
      const publisher = asText(article.publisher);
      if (publisher) facts.push({ label: 'Publisher', value: publisher });
      if (facts.length) schema.push({ type: 'Article', facts });
    }

    const product = objects.find((obj) => typeMatches(obj, 'Product'));
    if (product) {
      const facts: SchemaFact[] = [];
      const name = asText(product.name);
      if (name) facts.push({ label: 'Product', value: name });
      const brand = asText(product.brand);
      if (brand) facts.push({ label: 'Brand', value: brand });
      const offers = product.offers;
      const offerObject = Array.isArray(offers)
        ? offers.find(isObject)
        : isObject(offers)
          ? offers
          : null;
      if (offerObject) {
        const price = asText(offerObject.price ?? offerObject.lowPrice);
        const currency = asText(offerObject.priceCurrency);
        if (price) facts.push({ label: 'Price', value: `${price} ${currency}`.trim() });
        const availability = asText(offerObject.availability);
        if (availability) facts.push({ label: 'Availability', value: availability });
      }
      const rating = product.aggregateRating;
      if (isObject(rating)) {
        const value = asText(rating.ratingValue);
        const count = asText(rating.reviewCount ?? rating.ratingCount);
        if (value) facts.push({ label: 'Rating', value: `${value}${count ? ` (${count})` : ''}` });
      }
      if (facts.length) schema.push({ type: 'Product', facts });
    }

    const breadcrumb = objects.find((obj) => typeMatches(obj, 'BreadcrumbList'));
    if (breadcrumb) {
      const items = breadcrumb.itemListElement;
      const count = Array.isArray(items) ? items.length : 0;
      const names = Array.isArray(items)
        ? items
            .map((item) => (isObject(item) ? asText(item.name) : ''))
            .filter(Boolean)
            .join(' › ')
        : '';
      if (count) {
        schema.push({
          type: 'BreadcrumbList',
          facts: [
            { label: 'Levels', value: String(count) },
            ...(names ? [{ label: 'Trail', value: clip(names, 300) }] : []),
          ],
        });
      }
    }

    const faq = objects.find((obj) => typeMatches(obj, 'FAQPage'));
    if (faq && Array.isArray(faq.mainEntity)) {
      schema.push({
        type: 'FAQPage',
        facts: [{ label: 'Questions', value: String(faq.mainEntity.length) }],
      });
    }

    const organization = objects.find((obj) => typeMatches(obj, 'Organization'));
    if (organization) {
      const facts: SchemaFact[] = [];
      const name = asText(organization.name);
      if (name) facts.push({ label: 'Organization', value: name });
      const url = asText(organization.url);
      if (url) facts.push({ label: 'URL', value: url });
      if (facts.length) schema.push({ type: 'Organization', facts });
    }
  }

  const visibleTextFrom = (root: Element): string => {
    const parts: string[] = [];
    try {
      const walker = doc.createTreeWalker(root, 4);
      let node: Node | null = walker.nextNode();
      let seen = 0;
      while (node && seen < 20_000) {
        seen += 1;
        const parent = node.parentElement;
        if (
          parent &&
          parent.getClientRects().length > 0 &&
          !parent.closest(
            'nav,header,footer,aside,script,style,noscript,template,form,button,select,option,textarea,h1,h2,h3,h4,h5,h6,svg,video,iframe',
          )
        ) {
          const text = norm(node.textContent);
          if (text) parts.push(text);
        }
        node = walker.nextNode();
      }
    } catch {
      // Fall back to the element's own text if the walker fails.
    }
    return parts.join('\n');
  };

  const mainTextFor = (): string => {
    const candidates = Array.from(
      doc.querySelectorAll(
        'article, main, [role="main"], [itemprop="articleBody"], .post-content, .entry-content, .article-body, .article__body, .story-body, #content, .content',
      ),
    );
    let bestElement: Element | null = null;
    let bestLength = 0;
    for (const candidate of candidates) {
      if (!hasRects(candidate)) continue;
      let text = '';
      try {
        text = (candidate as HTMLElement).innerText || candidate.textContent || '';
      } catch {
        text = candidate.textContent || '';
      }
      if (text.length > bestLength) {
        bestLength = text.length;
        bestElement = candidate;
      }
    }
    if (bestElement && bestLength >= 400) {
      const cleaned = visibleTextFrom(bestElement);
      if (cleaned.trim()) return cleaned;
    }
    const bodyText = doc.body ? visibleTextFrom(doc.body) : '';
    if (bodyText.trim()) return bodyText;
    return doc.body?.innerText || doc.body?.textContent || '';
  };

  let mainText = mainTextFor()
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (mainText.length > cfg.maxText) {
    mainText = mainText.slice(0, cfg.maxText);
    truncation.push(`Visible text was capped at ${cfg.maxText.toLocaleString()} characters.`);
  }

  const selection = clip(norm(cfg.selection), 20_000);

  const navEntry = (() => {
    try {
      return performance.getEntriesByType('navigation')[0] as
        | PerformanceNavigationTiming
        | undefined;
    } catch {
      return undefined;
    }
  })();
  const paintEntries = (() => {
    try {
      return performance.getEntriesByType('paint');
    } catch {
      return [];
    }
  })();
  const resourceEntries = (() => {
    try {
      return performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    } catch {
      return [];
    }
  })();
  const fcpEntry = paintEntries.find((entry) => entry.name === 'first-contentful-paint');

  const resourceGroups = new Map<string, { count: number; bytes: number }>();
  let resourceBytes = 0;
  for (const entry of resourceEntries) {
    const bytes = Number(entry.transferSize) || 0;
    resourceBytes += bytes;
    const rawType = entry.initiatorType || 'other';
    const type =
      rawType === 'link'
        ? 'css'
        : rawType === 'img'
          ? 'image'
          : rawType === 'script'
            ? 'script'
            : rawType === 'css'
              ? 'css'
              : rawType === 'fetch' || rawType === 'xmlhttprequest'
                ? 'fetch'
                : rawType;
    const group = resourceGroups.get(type) ?? { count: 0, bytes: 0 };
    group.count += 1;
    group.bytes += bytes;
    resourceGroups.set(type, group);
  }

  const resources: ResourceGroup[] = Array.from(resourceGroups.entries())
    .map(([type, value]) => ({ type, count: value.count, bytes: value.bytes }))
    .sort((a, b) => b.bytes - a.bytes);

  const navTransfer = Number(navEntry?.transferSize) || 0;
  const performanceInfo: PerformanceInfo = {
    ttfb: Math.max(0, Number(navEntry?.responseStart) - Number(navEntry?.startTime) || 0),
    fcp: Math.max(0, Number(fcpEntry?.startTime) || 0),
    domContentLoaded: Math.max(
      0,
      Number(navEntry?.domContentLoadedEventEnd) - Number(navEntry?.startTime) || 0,
    ),
    load: Math.max(0, Number(navEntry?.loadEventEnd) - Number(navEntry?.startTime) || 0),
    transferBytes: navTransfer + resourceBytes,
    encodedBodyBytes: Number(navEntry?.encodedBodySize) || 0,
    resourceCount: resourceEntries.length,
    resourceBytes,
    reported: navTransfer + resourceBytes > 0,
  };

  const thirdPartyScriptHosts: DomainCount[] = Array.from(scriptHosts.entries())
    .map(([domain, count]) => ({ domain, count }))
    .sort((a, b) => b.count - a.count);
  const externalDomains: DomainCount[] = Array.from(externalHosts.entries())
    .map(([domain, count]) => ({ domain, count }))
    .sort((a, b) => b.count - a.count);

  const technologies: Technology[] = [];
  const addTech = (
    name: string,
    confidence: Technology['confidence'],
    evidence: string,
  ): void => {
    if (!technologies.some((tech) => tech.name === name)) {
      technologies.push({ name, confidence, evidence });
    }
  };

  const generator = metaMap.get('generator') || '';
  const allHrefs = [
    ...stylesheets.map((sheet) => sheet.href),
    ...scripts.map((script) => script.src),
  ].join(' ').toLowerCase();
  const markers = doc.documentElement.innerHTML.slice(0, 400_000).toLowerCase();
  const maybe = (condition: boolean, name: string, confidence: Technology['confidence'], evidence: string) => {
    if (condition) addTech(name, confidence, evidence);
  };

  maybe(/\bwordpress\b/i.test(generator) || markers.includes('/wp-content/'), 'WordPress', 'detected', 'generator or /wp-content/');
  maybe(markers.includes('cdn.shopify.com') || allHrefs.includes('shopify'), 'Shopify', 'detected', 'Shopify CDN assets');
  maybe(generator.toLowerCase().includes('ghost'), 'Ghost', 'detected', 'generator');
  maybe(generator.toLowerCase().includes('hugo'), 'Hugo', 'detected', 'generator');
  maybe(generator.toLowerCase().includes('jekyll'), 'Jekyll', 'detected', 'generator');
  maybe(generator.toLowerCase().includes('drupal') || markers.includes('/sites/default/files/'), 'Drupal', 'detected', 'generator or asset path');
  maybe(markers.includes('data-wf-page') || allHrefs.includes('webflow'), 'Webflow', 'detected', 'Webflow markers');
  maybe(markers.includes('wixstatic.com'), 'Wix', 'detected', 'Wix static assets');
  maybe(markers.includes('squarespace'), 'Squarespace', 'detected', 'Squarespace assets');
  maybe(Boolean(doc.querySelector('#__next')) || allHrefs.includes('/_next/'), 'Next.js', 'detected', '#__next or /_next/');
  maybe(Boolean(doc.querySelector('#__nuxt')) || allHrefs.includes('/_nuxt/'), 'Nuxt', 'detected', '#__nuxt or /_nuxt/');
  maybe(Boolean(doc.querySelector('#___gatsby')) || allHrefs.includes('/page-data/'), 'Gatsby', 'detected', 'Gatsby markers');
  maybe(Boolean(doc.querySelector('astro-island')) || markers.includes('data-astro-'), 'Astro', 'detected', 'astro-island');
  maybe(Boolean(doc.querySelector('[data-reactroot]')) || allHrefs.includes('react'), 'React', allHrefs.includes('react') ? 'detected' : 'possible', 'React markers');
  maybe(Boolean(doc.querySelector('[data-v-app]')) || Boolean(doc.querySelector('[data-server-rendered]')), 'Vue', 'detected', 'Vue markers');
  maybe(Boolean(doc.querySelector('[ng-version]')) || Boolean(doc.querySelector('[ng-app]')), 'Angular', 'detected', 'Angular markers');
  maybe(allHrefs.includes('jquery'), 'jQuery', 'detected', 'jquery script');
  maybe(allHrefs.includes('bootstrap'), 'Bootstrap', 'detected', 'bootstrap asset');
  maybe(Boolean(doc.querySelector('[class*="svelte-"]')), 'Svelte', 'possible', 'Svelte-style class names');

  const trackerRules: Array<{ name: string; pattern: RegExp }> = [
    { name: 'Google Tag Manager', pattern: /googletagmanager\.com/i },
    { name: 'Google Analytics', pattern: /google-analytics\.com|gtag\/js/i },
    { name: 'Meta Pixel', pattern: /connect\.facebook\.net|facebook\.com\/tr/i },
    { name: 'Hotjar', pattern: /hotjar\.com/i },
    { name: 'Segment', pattern: /segment\.(com|io)/i },
    { name: 'Mixpanel', pattern: /mixpanel\.com/i },
    { name: 'Plausible', pattern: /plausible\.io/i },
    { name: 'Umami', pattern: /umami/i },
    { name: 'Matomo', pattern: /matomo/i },
    { name: 'Microsoft Clarity', pattern: /clarity\.ms/i },
    { name: 'TikTok Pixel', pattern: /analytics\.tiktok\.com/i },
    { name: 'LinkedIn Insight', pattern: /snap\.licdn\.com/i },
    { name: 'X Ads', pattern: /static\.ads-twitter\.com/i },
    { name: 'Pinterest Tag', pattern: /ct\.pinterest\.com/i },
    { name: 'Criteo', pattern: /criteo/i },
    { name: 'DoubleClick', pattern: /doubleclick\.net/i },
    { name: 'Amazon Ads', pattern: /amazon-adsystem\.com/i },
    { name: 'Taboola', pattern: /taboola/i },
    { name: 'Outbrain', pattern: /outbrain/i },
  ];
  const trackers: Tracker[] = [];
  for (const rule of trackerRules) {
    if (rule.pattern.test(allHrefs)) {
      const host =
        allHrefs
          .split(' ')
          .find((href) => rule.pattern.test(href))
          ?.replace(/^https?:\/\//, '')
          .split('/')[0] ?? '';
      trackers.push({ name: rule.name, host });
    }
  }

  const mixedContent: MixedContentItem[] = [];
  if (loc.protocol === 'https:') {
    const mixedSelectors = [
      ['script[src^="http:"]', 'script'],
      ['link[rel~="stylesheet"][href^="http:"]', 'stylesheet'],
      ['img[src^="http:"]', 'image'],
      ['iframe[src^="http:"]', 'iframe'],
      ['video[src^="http:"]', 'video'],
      ['source[src^="http:"]', 'source'],
    ] as const;
    for (const [selector, kind] of mixedSelectors) {
      for (const el of Array.from(doc.querySelectorAll(selector))) {
        if (mixedContent.length >= 30) break;
        const src =
          el.getAttribute('src') || el.getAttribute('href') || '';
        mixedContent.push({ url: clip(absolute(src), 500), kind });
      }
    }
  }

  const html = doc.documentElement.outerHTML;
  let htmlBytes = 0;
  try {
    htmlBytes = new Blob([html]).size;
  } catch {
    htmlBytes = html.length;
  }

  const queryParamCount = Array.from(new URLSearchParams(loc.search).keys()).length;
  const cookieCount = doc.cookie
    ? doc.cookie.split(';').filter((part) => part.trim()).length
    : 0;
  let localStorageKeys = 0;
  let sessionStorageKeys = 0;
  try {
    localStorageKeys = window.localStorage.length;
  } catch {
    localStorageKeys = 0;
  }
  try {
    sessionStorageKeys = window.sessionStorage.length;
  } catch {
    sessionStorageKeys = 0;
  }

  const metaValue = (key: string): string => clip(metaMap.get(key) || '', 1000);

  return {
    url: loc.href,
    origin: loc.origin,
    host: loc.hostname,
    protocol: loc.protocol.replace(':', ''),
    path: loc.pathname,
    queryParamCount,
    title: clip(norm(doc.title), 500),
    description: metaValue('description'),
    canonical,
    lang: clip(doc.documentElement.lang || '', 30),
    dir: clip(
      doc.documentElement.dir ||
        (() => {
          try {
            return getComputedStyle(doc.documentElement).direction;
          } catch {
            return '';
          }
        })(),
      10,
    ),
    charset: clip(doc.characterSet || '', 40),
    contentType: clip(doc.contentType || '', 80),
    compatMode: clip(doc.compatMode || '', 20),
    viewport: metaValue('viewport'),
    themeColor: metaValue('theme-color'),
    robots: metaValue('robots'),
    generator,
    author: metaValue('author'),
    siteName: metaValue('og:site_name'),
    ogType: metaValue('og:type'),
    publishedTime: metaValue('article:published_time'),
    modifiedTime: metaValue('article:modified_time'),
    favicon,
    hreflang,
    meta: metaTable,
    social,
    headings,
    mainText,
    paragraphCount: doc.querySelectorAll('p').length,
    listCount: doc.querySelectorAll('ul, ol').length,
    tableCount: doc.querySelectorAll('table').length,
    codeBlockCount: doc.querySelectorAll('pre, code').length,
    counts,
    links,
    images,
    forms,
    iframes,
    videos,
    scripts,
    stylesheets,
    fonts,
    jsonLd,
    schema,
    performance: performanceInfo,
    htmlBytes,
    resources,
    externalDomains,
    imageFormats: imageFormatsList,
    thirdPartyScriptHosts,
    technologies,
    trackers,
    cookies: cookieCount,
    localStorageKeys,
    sessionStorageKeys,
    mixedContent,
    insecureForms: insecureFormCount,
    noopenerIssues: counts.targetBlankUnsafe,
    truncation,
    selection,
    extractedAt: Date.now(),
  };
}
