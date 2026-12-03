import { useEffect, useMemo, useRef, useState } from 'react';
import { browser } from 'wxt/browser';

import { Brand, SiteMark } from '@/components/Brand';
import { CheckRow } from '@/components/CheckRow';
import { CopyButton } from '@/components/CopyButton';
import { Stat } from '@/components/Layout';
import { ScoreDial } from '@/components/ScoreDial';
import { SpecimenGlyph } from '@/components/SpecimenGlyph';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Toast } from '@/components/Toast';
import { useSettings } from '@/components/useSettings';
import {
  ChevronDownIcon,
  CloseIcon,
  ExternalLinkIcon,
  LockIcon,
  PrinterIcon,
  RefreshIcon,
  SettingsIcon,
} from '@/components/icons';
import { ERROR_COPY, sendMessage } from '@/lib/messaging';
import {
  buildBrief,
  buildMarkdown,
  formatDate,
  formatIsoDate,
  reportToJson,
  timeAgo,
} from '@/lib/report-format';
import { getReport } from '@/lib/storage';
import { closeCurrentTab } from '@/lib/tabs';
import type { AppError, Report } from '@/lib/types';
import { formatBytes, prettyUrl } from '@/lib/url';

import { CategoryBar } from './ReportBits';
import {
  AccessibilitySection,
  ContentSection,
  LinksSection,
  MediaSection,
  RawSection,
  SeoSection,
  TechnicalSection,
} from './ReportSections';

const NAV = [
  { id: 'overview', label: 'Overview' },
  { id: 'content', label: 'Content' },
  { id: 'seo', label: 'Search & sharing' },
  { id: 'accessibility', label: 'Accessibility' },
  { id: 'links', label: 'Links' },
  { id: 'media', label: 'Media' },
  { id: 'technical', label: 'Technical' },
  { id: 'raw', label: 'All data' },
] as const;

function downloadJson(report: Report) {
  const json = reportToJson(report);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `pagelens-${report.host.replace(/[^a-z0-9.-]/gi, '-')}.json`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function navCount(report: Report, id: string): string | null {
  const issueCount = (checks: Report['checks']) =>
    checks.filter((check) => check.status === 'fail' || check.status === 'warn').length;
  if (id === 'content') return String(report.content.headings.length);
  if (id === 'seo') {
    const issues = issueCount(report.seo.checks);
    return issues ? String(issues) : null;
  }
  if (id === 'accessibility') {
    const issues = issueCount(report.accessibility.checks);
    return issues ? String(issues) : null;
  }
  if (id === 'links') return report.links.total.toLocaleString();
  if (id === 'media') return report.media.images.total.toLocaleString();
  if (id === 'technical') {
    const issues = issueCount(report.technical.checks);
    return issues ? String(issues) : null;
  }
  if (id === 'raw') return String(report.technical.metaTable.length);
  return null;
}

export default function App() {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const initialErrorCode = params.get('error');
  const initialErrorMessage = params.get('message');
  const initialHost = params.get('host') || '';
  const [reportId, setReportId] = useState<string | null>(params.get('id'));
  const [report, setReport] = useState<Report | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>(
    initialErrorCode ? 'missing' : 'loading',
  );
  const [pageError, setPageError] = useState<AppError | null>(
    initialErrorCode
      ? {
          code: initialErrorCode as AppError['code'],
          message: initialErrorMessage || '',
        }
      : null,
  );
  const [toast, setToast] = useState<string | null>(null);
  const [rescanning, setRescanning] = useState(false);
  const [activeSection, setActiveSection] = useState('overview');
  const { settings, update } = useSettings();
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!reportId) {
      setPageError({
        code: 'REPORT_EXPIRED',
        message: 'No report id was provided.',
      });
      setStatus('missing');
      return;
    }
    let alive = true;
    setStatus('loading');
    void getReport(reportId).then((next) => {
      if (!alive) return;
      if (!next) {
        setPageError({
          code: 'REPORT_EXPIRED',
          message: 'The report is no longer in session storage.',
        });
        setStatus('missing');
        return;
      }
      setReport(next);
      setStatus('ready');
    });
    return () => {
      alive = false;
    };
  }, [reportId]);

  useEffect(() => {
    if (!report) return;
    document.title = `${report.title} — PageLens`;
    const elements = Array.from(document.querySelectorAll<HTMLElement>('[data-section]'));
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) setActiveSection(visible.target.id);
      },
      { rootMargin: '-18% 0px -68% 0px', threshold: [0, 0.2, 0.6] },
    );
    for (const element of elements) observer.observe(element);
    return () => observer.disconnect();
  }, [report]);

  const closeToast = useMemo(() => () => setToast(null), []);

  if (status === 'loading') {
    return <ReportLoading />;
  }

  if (status === 'missing' || !report || pageError) {
    return (
      <ErrorView
        error={
          pageError ?? {
            code: 'REPORT_EXPIRED',
            message: 'The report could not be loaded.',
          }
        }
        host={initialHost}
        onClose={() => void closeCurrentTab()}
        onSettings={() => void browser.runtime.openOptionsPage()}
      />
    );
  }

  const failCount = report.checks.filter((check) => check.status === 'fail').length;
  const warnCount = report.checks.filter((check) => check.status === 'warn').length;

  const handleHighlight = async (selector: string) => {
    const response = await sendMessage<{ highlighted: boolean }>({
      type: 'highlight',
      tabId: report.tabId,
      selector,
    });
    if (!response.ok) {
      setToast(response.error.message);
      return;
    }
    if (!response.data.highlighted) {
      setToast('That item is no longer on the page.');
      return;
    }
    try {
      await browser.tabs.update(report.tabId, { active: true });
    } catch {
      setToast('The page is no longer open.');
    }
  };

  const handleViewPage = async () => {
    try {
      await browser.tabs.update(report.tabId, { active: true });
    } catch {
      setToast('The page is no longer open.');
    }
  };

  const handleRescan = async () => {
    if (rescanning) return;
    setRescanning(true);
    const response = await sendMessage<{ reportId: string }>({
      type: 'scan',
      tabId: report.tabId,
      force: true,
    });
    if (!response.ok) {
      setRescanning(false);
      setToast(response.error.message);
      return;
    }
    const next = await getReport(response.data.reportId);
    setRescanning(false);
    if (!next) {
      setToast('Couldn’t find the new report.');
      return;
    }
    setReport(next);
    setReportId(next.id);
    window.history.replaceState(null, '', `?id=${encodeURIComponent(next.id)}`);
    setToast('Report updated.');
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const identityTags = Array.from(
    new Set(
      [
        report.siteName,
        report.author,
        report.ogType,
        report.publishedTime ? `Published ${formatIsoDate(report.publishedTime)}` : '',
        report.modifiedTime ? `Updated ${formatIsoDate(report.modifiedTime)}` : '',
        report.lang,
        report.generator,
        ...report.identity.schemaTypes,
      ].filter((value): value is string => Boolean(value)),
    ),
  );

  return (
    <div className="report-page">
      <a className="skip-link" href="#overview">
        Skip to report
      </a>

      <header className="topbar">
        <div className="topbar-brand">
          <Brand />
        </div>
        <div className="topbar-actions">
          <button
            type="button"
            className="btn btn-sm topbar-view"
            onClick={() => void handleViewPage()}
          >
            <ExternalLinkIcon size={13} />
            <span>Open page</span>
          </button>
          <ThemeToggle
            theme={settings?.theme ?? 'system'}
            onChange={(theme) => void update({ theme })}
          />
          <button
            type="button"
            className="icon-btn topbar-optional"
            onClick={() => window.print()}
            title="Print report"
            aria-label="Print report"
          >
            <PrinterIcon size={15} />
          </button>
          <button
            type="button"
            className="icon-btn topbar-optional"
            onClick={() => void browser.runtime.openOptionsPage()}
            title="PageLens settings"
            aria-label="Open PageLens settings"
          >
            <SettingsIcon size={15} />
          </button>
          <details className="export-menu">
            <summary className="btn btn-sm">
              Export
              <ChevronDownIcon size={13} />
            </summary>
            <div className="export-popover">
              <CopyButton
                text={buildBrief(report)}
                label="Copy summary"
                className="export-item"
                onCopied={(ok) => setToast(ok ? 'Summary copied.' : 'Could not copy.')}
              />
              <CopyButton
                text={buildMarkdown(report)}
                label="Copy report text"
                className="export-item"
                onCopied={(ok) => setToast(ok ? 'Report text copied.' : 'Could not copy.')}
              />
              <button
                type="button"
                className="btn export-item"
                onClick={() => downloadJson(report)}
              >
                Download data
              </button>
              <button
                type="button"
                className="btn export-item"
                onClick={() => window.print()}
              >
                Print
              </button>
            </div>
          </details>
        </div>
      </header>

      <main className="report-main" ref={topRef}>
        <section
          id="overview"
          data-section="overview"
          className="report-overview"
          aria-labelledby="overview-title"
        >
          <div className="overview-status">
            <span className="status-tag">Page report</span>
            <span className="status-item">Scanned {timeAgo(report.scannedAt)}</span>
            <span className="status-item">{report.score.total} / 100</span>
            <button
              type="button"
              className="btn btn-sm rescan-btn"
              onClick={() => void handleRescan()}
              disabled={rescanning}
            >
              <RefreshIcon size={12} className={rescanning ? 'spin' : undefined} />
              {rescanning ? 'Scanning' : 'Scan again'}
            </button>
          </div>

          <div className="overview-hero">
            <div className="overview-main">
              <div className="overview-identity">
                <SiteMark host={report.host} size="lg" />
                <div className="overview-identity-copy">
                  <div className="overview-host">
                    <span>{report.host}</span>
                    {report.technical.https && (
                      <span className="overview-lock" title="Secure connection">
                        <LockIcon size={11} />
                      </span>
                    )}
                    <span className="tag">{report.protocol}</span>
                  </div>
                  <span className="overview-url mono" title={report.url}>
                    {prettyUrl(report.url, 88)}
                  </span>
                </div>
              </div>

              <h1 id="overview-title" className="overview-title">
                {report.title}
              </h1>
              {report.description && (
                <p className="overview-description clamp-3">{report.description}</p>
              )}
              {identityTags.length > 0 && (
                <div className="identity-tags">
                  {identityTags.map((tag) => (
                    <span className="tag" key={tag} title={tag}>
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <aside className="instrument-panel score-card" aria-label="Page score">
              <div className="score-card-head">
                <span>Page score</span>
                <span>{report.checks.length} checks</span>
              </div>
              <div className="score-card-main">
                <ScoreDial
                  score={report.score.total}
                  grade={report.score.grade}
                  size={164}
                  showGrade={false}
                />
                <div className="score-card-copy">
                  <span className="score-grade">{report.score.grade}</span>
                  <span className="score-caption">
                    {failCount === 0 ? '0 problems' : `${failCount} problem${failCount === 1 ? '' : 's'}`}
                    {' · '}
                    {warnCount} to review
                  </span>
                  <span className="score-note">
                    A PageLens score, not Google or Lighthouse.
                  </span>
                </div>
              </div>
              <div className="category-list">
                {report.score.categories.map((category) => (
                  <CategoryBar
                    key={category.id}
                    label={category.label}
                    score={category.score}
                  />
                ))}
              </div>
            </aside>
          </div>

          <div className="overview-grid">
            <div className="panel summary-panel">
              <div className="panel-head">
                <span className="mono-label">Page summary</span>
                <span className="mono-label">made from this page</span>
              </div>
              {report.summary.sentences.length > 0 ? (
                <ul className="summary-list">
                  {report.summary.sentences.map((sentence, index) => (
                    <li key={`${index}-${sentence.slice(0, 24)}`}>{sentence}</li>
                  ))}
                </ul>
              ) : (
                <p className="muted small">No readable text was found.</p>
              )}
              <div className="keyword-row">
                <span className="mono-label">Common words</span>
                <div className="keyword-chips">
                  {report.summary.keywords.slice(0, 8).map((keyword) => (
                    <span className="keyword-chip" key={keyword.term}>
                      {keyword.term}
                      <b className="num">{keyword.count}</b>
                    </span>
                  ))}
                </div>
              </div>
              <p className="report-note">{report.summary.note}</p>
            </div>

            <div className="panel issues-panel">
              <div className="panel-head">
                <span className="mono-label">Problems to fix</span>
                <span className="mono-label">{report.topIssues.length} found</span>
              </div>
              {report.topIssues.length > 0 ? (
                <div className="top-issues">
                  {report.topIssues.map((check) => (
                    <CheckRow key={check.id} check={check} onHighlight={handleHighlight} />
                  ))}
                </div>
              ) : (
                <p className="all-clear">
                  <span className="severity severity-pass">OK</span>
                  No problems found.
                </p>
              )}
              <p className="report-note">Select Show to find the item on the page.</p>
            </div>
          </div>

          <div className="quick-stats">
            <Stat label="Words" value={report.summary.wordCount.toLocaleString()} />
            <Stat label="Read time" value={`${report.summary.readingTimeMin} min`} />
            <Stat label="Images" value={report.media.images.total.toLocaleString()} />
            <Stat label="Links" value={report.links.total.toLocaleString()} />
            <Stat label="Page elements" value={report.technical.domNodes.toLocaleString()} />
            <Stat label="Page size" value={formatBytes(report.technical.pageWeightBytes)} />
          </div>
        </section>

        <div className="report-layout">
          <aside className="report-nav" aria-label="Report sections">
            <div className="report-nav-inner">
              <span className="mono-label nav-label">Sections</span>
              <nav>
                {NAV.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className={activeSection === item.id ? 'nav-link nav-link-active' : 'nav-link'}
                    onClick={() => setActiveSection(item.id)}
                    aria-current={activeSection === item.id ? 'true' : undefined}
                  >
                    <span className="nav-text">{item.label}</span>
                    {navCount(report, item.id) && (
                      <span className="nav-count mono">{navCount(report, item.id)}</span>
                    )}
                  </a>
                ))}
              </nav>
              <div className="nav-foot">
                <span className="mono-label">Scanned</span>
                <span className="nav-foot-value">{formatDate(report.scannedAt)}</span>
                <span className="nav-foot-note">
                  Reports clear after 30 minutes or when Chrome closes.
                </span>
              </div>
            </div>
          </aside>

          <div className="report-sections">
            <ContentSection report={report} onHighlight={handleHighlight} />
            <SeoSection report={report} onHighlight={handleHighlight} />
            <AccessibilitySection report={report} onHighlight={handleHighlight} />
            <LinksSection report={report} onHighlight={handleHighlight} />
            <MediaSection report={report} onHighlight={handleHighlight} />
            <TechnicalSection report={report} onHighlight={handleHighlight} />
            <RawSection report={report} />
          </div>
        </div>

        <footer className="report-footer">
          <span className="mono-label">PageLens · page report</span>
          <span className="report-footer-note">
            Runs only on this page. No uploads. The score is a PageLens rating, not Google or
            Lighthouse.
          </span>
        </footer>
      </main>

      {toast && <Toast message={toast} onClose={closeToast} />}
    </div>
  );
}

function ReportLoading() {
  return (
    <div className="report-page">
      <header className="topbar">
        <Brand />
      </header>
      <main className="report-main">
        <div className="report-loading" role="status" aria-label="Loading report">
          <div className="skeleton" style={{ width: 120, height: 11 }} />
          <div className="skeleton" style={{ width: '70%', height: 58, marginTop: 20 }} />
          <div className="skeleton" style={{ width: '45%', height: 20, marginTop: 14 }} />
          <div className="loading-grid">
            <div className="skeleton" style={{ height: 280 }} />
            <div className="skeleton" style={{ height: 280 }} />
          </div>
        </div>
      </main>
    </div>
  );
}

function ErrorView({
  error,
  host,
  onClose,
  onSettings,
}: {
  error: AppError;
  host: string;
  onClose: () => void;
  onSettings: () => void;
}) {
  const copy = ERROR_COPY[error.code] ?? ERROR_COPY.UNKNOWN;
  const glyph =
    error.code === 'REPORT_EXPIRED' || error.code === 'TAB_CLOSED' ? 'expired' : 'locked';
  return (
    <div className="report-page error-page">
      <header className="topbar">
        <Brand />
        <div className="topbar-actions">
          <button type="button" className="icon-btn" onClick={onSettings} aria-label="Open settings">
            <SettingsIcon size={15} />
          </button>
        </div>
      </header>
      <main className="error-main">
        <div className="error-card">
          <span className="empty-glyph">
            <SpecimenGlyph variant={glyph} />
          </span>
          <h1 className="error-title">{copy.title}</h1>
          <p className="error-body">{copy.body}</p>
          {host && <span className="error-host mono">{host}</span>}
          {error.message && <p className="error-detail">{error.message}</p>}
          <p className="error-action">{copy.action}</p>
          <div className="error-actions">
            <button type="button" className="btn btn-primary" onClick={onClose}>
              <CloseIcon size={14} /> Close this tab
            </button>
            <button type="button" className="btn" onClick={onSettings}>
              Open settings
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
