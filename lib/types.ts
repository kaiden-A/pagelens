export type Severity = 'pass' | 'warn' | 'fail' | 'info' | 'na';
export type CheckCategory = 'seo' | 'accessibility' | 'technical';

export interface Check {
  id: string;
  label: string;
  status: Severity;
  detail: string;
  weight: number;
  category: CheckCategory;
  selector?: string;
}

export interface CheckDefinition {
  id: string;
  label: string;
  weight: number;
  category: CheckCategory;
}

export interface MetaEntry {
  key: string;
  value: string;
}

export interface HreflangItem {
  lang: string;
  href: string;
}

export interface HeadingItem {
  level: number;
  text: string;
  selector: string;
}

export interface LinkItem {
  href: string;
  text: string;
  host: string;
  external: boolean;
  rel: string[];
  target: string;
  selector: string;
  kind: 'internal' | 'external' | 'hash' | 'mailto' | 'tel' | 'other';
  named: boolean;
  nofollow: boolean;
}

export interface ImageItem {
  src: string;
  alt: string | null;
  width: number;
  height: number;
  naturalWidth: number;
  naturalHeight: number;
  loading: string;
  srcset: boolean;
  format: string;
  decorative: boolean;
  visible: boolean;
  selector: string;
}

export interface FormField {
  type: string;
  name: string;
  label: string;
  labeled: boolean;
  placeholderOnly: boolean;
  autocomplete: string;
}

export interface FormInfo {
  action: string;
  method: string;
  fields: FormField[];
  insecure: boolean;
  selector: string;
}

export interface IframeItem {
  src: string;
  host: string;
  title: string;
  sandbox: string;
  loading: string;
  selector: string;
}

export interface VideoItem {
  src: string;
  poster: string;
  captions: boolean;
  autoplay: boolean;
  controls: boolean;
  selector: string;
}

export interface ScriptItem {
  src: string;
  host: string;
  external: boolean;
  inline: boolean;
  async: boolean;
  defer: boolean;
  module: boolean;
  integrity: boolean;
  inHead: boolean;
  selector: string;
}

export interface StylesheetItem {
  href: string;
  host: string;
  external: boolean;
  media: string;
}

export interface FontItem {
  family: string;
  weight: string;
  style: string;
  status: string;
}

export interface JsonLdBlock {
  raw: string;
  types: string[];
  error: string;
}

export interface SchemaFact {
  label: string;
  value: string;
}

export interface SchemaBlock {
  type: string;
  facts: SchemaFact[];
}

export interface ResourceGroup {
  type: string;
  count: number;
  bytes: number;
}

export interface DomainCount {
  domain: string;
  count: number;
}

export interface MixedContentItem {
  url: string;
  kind: string;
}

export interface Technology {
  name: string;
  confidence: 'detected' | 'possible';
  evidence: string;
}

export interface Tracker {
  name: string;
  host: string;
}

export interface PerformanceInfo {
  ttfb: number;
  fcp: number;
  domContentLoaded: number;
  load: number;
  transferBytes: number;
  encodedBodyBytes: number;
  resourceCount: number;
  resourceBytes: number;
  reported: boolean;
}

export interface PageCounts {
  links: number;
  internalLinks: number;
  externalLinks: number;
  nofollowLinks: number;
  emptyLinks: number;
  hashLinks: number;
  mailLinks: number;
  telLinks: number;
  javascriptLinks: number;
  images: number;
  imagesMissingAlt: number;
  decorativeImages: number;
  lazyImages: number;
  trackingPixels: number;
  iframes: number;
  videos: number;
  videosWithoutCaptions: number;
  forms: number;
  formFields: number;
  unlabeledFields: number;
  passwordFields: number;
  buttons: number;
  emptyButtons: number;
  headings: number;
  h1: number;
  duplicateIds: number;
  positiveTabindex: number;
  targetBlank: number;
  targetBlankUnsafe: number;
  scripts: number;
  inlineScripts: number;
  blockingScripts: number;
  stylesheets: number;
  inlineStyles: number;
  domNodes: number;
}

export interface PageSnapshot {
  url: string;
  origin: string;
  host: string;
  protocol: string;
  path: string;
  queryParamCount: number;
  title: string;
  description: string;
  canonical: string;
  lang: string;
  dir: string;
  charset: string;
  contentType: string;
  compatMode: string;
  viewport: string;
  themeColor: string;
  robots: string;
  generator: string;
  author: string;
  siteName: string;
  ogType: string;
  publishedTime: string;
  modifiedTime: string;
  favicon: string;
  hreflang: HreflangItem[];
  meta: MetaEntry[];
  social: Record<string, string>;
  headings: HeadingItem[];
  mainText: string;
  paragraphCount: number;
  listCount: number;
  tableCount: number;
  codeBlockCount: number;
  counts: PageCounts;
  links: LinkItem[];
  images: ImageItem[];
  forms: FormInfo[];
  iframes: IframeItem[];
  videos: VideoItem[];
  scripts: ScriptItem[];
  stylesheets: StylesheetItem[];
  fonts: FontItem[];
  jsonLd: JsonLdBlock[];
  schema: SchemaBlock[];
  performance: PerformanceInfo;
  htmlBytes: number;
  resources: ResourceGroup[];
  externalDomains: DomainCount[];
  imageFormats: DomainCount[];
  thirdPartyScriptHosts: DomainCount[];
  technologies: Technology[];
  trackers: Tracker[];
  cookies: number;
  localStorageKeys: number;
  sessionStorageKeys: number;
  mixedContent: MixedContentItem[];
  insecureForms: number;
  noopenerIssues: number;
  truncation: string[];
  selection: string;
  extractedAt: number;
}

export interface ScoreCategory {
  id: CheckCategory;
  label: string;
  score: number;
  weight: number;
}

export interface ScoreSummary {
  total: number;
  grade: string;
  label: string;
  categories: ScoreCategory[];
}

export interface Keyword {
  term: string;
  count: number;
  density: number;
}

export interface Summary {
  sentences: string[];
  keywords: Keyword[];
  phrases: string[];
  wordCount: number;
  charCount: number;
  sentenceCount: number;
  readingTimeMin: number;
  readability: { score: number; label: string } | null;
  note: string;
}

export interface SeoSection {
  title: string;
  titleLength: number;
  description: string;
  descriptionLength: number;
  canonical: string;
  robots: string;
  viewport: string;
  lang: string;
  hreflang: HreflangItem[];
  social: Record<string, string>;
  schemaTypes: string[];
  schema: SchemaBlock[];
  jsonLdErrors: string[];
  checks: Check[];
}

export interface ContentSection {
  headings: HeadingItem[];
  stats: {
    words: number;
    chars: number;
    sentences: number;
    paragraphs: number;
    lists: number;
    tables: number;
    codeBlocks: number;
    readingTimeMin: number;
  };
  readability: { score: number; label: string } | null;
  keywords: Keyword[];
  phrases: string[];
  note: string;
}

export interface LinksSection {
  total: number;
  internal: number;
  external: number;
  nofollow: number;
  empty: number;
  hash: number;
  mail: number;
  tel: number;
  javascript: number;
  uniqueDomains: number;
  domains: DomainCount[];
  items: LinkItem[];
}

export interface MediaSection {
  images: {
    total: number;
    missingAlt: number;
    decorative: number;
    lazy: number;
    trackingPixels: number;
    formats: DomainCount[];
    items: ImageItem[];
  };
  iframes: IframeItem[];
  videos: VideoItem[];
  fonts: FontItem[];
}

export interface AccessibilitySection {
  altCoverage: number;
  labeledFields: number;
  unlabeledFields: number;
  emptyLinks: number;
  totalLinks: number;
  iframeTitles: number;
  totalIframes: number;
  headingSkips: number;
  duplicateIds: number;
  positiveTabindex: number;
  targetBlankUnsafe: number;
  videosWithoutCaptions: number;
  checks: Check[];
}

export interface TechnicalSection {
  https: boolean;
  mixedContent: MixedContentItem[];
  insecureForms: number;
  forms: FormInfo[];
  domNodes: number;
  htmlBytes: number;
  pageWeightBytes: number;
  contentType: string;
  charset: string;
  compatMode: string;
  dir: string;
  queryParamCount: number;
  themeColor: string;
  timings: PerformanceInfo;
  resources: ResourceGroup[];
  scripts: ScriptItem[];
  blockingScripts: number;
  inlineScripts: number;
  stylesheets: StylesheetItem[];
  thirdPartyScriptHosts: DomainCount[];
  technologies: Technology[];
  trackers: Tracker[];
  cookies: number;
  localStorageKeys: number;
  sessionStorageKeys: number;
  metaTable: MetaEntry[];
  schemaRaw: JsonLdBlock[];
  checks: Check[];
}

export interface SelectionSummary {
  text: string;
  words: number;
  chars: number;
  readingTimeMin: number;
  sentences: string[];
  keywords: Keyword[];
}

export interface Report {
  version: number;
  id: string;
  tabId: number;
  scannedAt: number;
  url: string;
  origin: string;
  host: string;
  protocol: string;
  title: string;
  description: string;
  lang: string;
  siteName: string;
  author: string;
  publishedTime: string;
  modifiedTime: string;
  ogType: string;
  generator: string;
  favicon: string;
  score: ScoreSummary;
  summary: Summary;
  identity: {
    siteName: string;
    author: string;
    publishedTime: string;
    modifiedTime: string;
    type: string;
    generator: string;
    schemaTypes: string[];
  };
  checks: Check[];
  topIssues: Check[];
  seo: SeoSection;
  content: ContentSection;
  links: LinksSection;
  media: MediaSection;
  accessibility: AccessibilitySection;
  technical: TechnicalSection;
  selection: SelectionSummary | null;
  truncation: string[];
}

export interface Settings {
  theme: 'system' | 'light' | 'dark';
  autoScan: boolean;
  showBadge: boolean;
  saveHistory: boolean;
  summarySentences: number;
  excludedDomains: string[];
}

export interface HistoryEntry {
  id: string;
  url: string;
  host: string;
  path: string;
  title: string;
  score: number;
  scannedAt: number;
}

export type ErrorCode =
  | 'RESTRICTED_PAGE'
  | 'NO_ACTIVE_TAB'
  | 'NO_HOST_ACCESS'
  | 'INJECTION_FAILED'
  | 'SCAN_TIMEOUT'
  | 'PAGE_NAVIGATED'
  | 'EXCLUDED_SITE'
  | 'REPORT_EXPIRED'
  | 'TAB_CLOSED'
  | 'UNKNOWN';

export interface AppError {
  code: ErrorCode;
  message: string;
}

export type ScanRequest = {
  type: 'scan';
  tabId?: number;
  force?: boolean;
  ignoreExclusions?: boolean;
  selection?: string;
};

export type CachedRequest = { type: 'cached'; tabId?: number };
export type HighlightRequest = {
  type: 'highlight';
  tabId: number;
  selector: string;
};
export type Request = ScanRequest | CachedRequest | HighlightRequest;

export type Response<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: AppError };
