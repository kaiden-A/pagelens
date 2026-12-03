import { useCallback, useEffect, useRef, useState } from 'react';
import { browser } from 'wxt/browser';

import { Brand, SiteMark } from '@/components/Brand';
import { CopyButton } from '@/components/CopyButton';
import { ScoreDial } from '@/components/ScoreDial';
import { StatusPill } from '@/components/CheckRow';
import { Stat } from '@/components/Layout';
import { SpecimenGlyph } from '@/components/SpecimenGlyph';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Toast } from '@/components/Toast';
import { useSettings } from '@/components/useSettings';
import {
  ExternalLinkIcon,
  LockIcon,
  RefreshIcon,
  SettingsIcon,
} from '@/components/icons';
import { ERROR_COPY, openReport, sendMessage } from '@/lib/messaging';
import { buildBrief, timeAgo } from '@/lib/report-format';
import { getReport } from '@/lib/storage';
import type { AppError, Report } from '@/lib/types';

type Phase = 'loading' | 'ready' | 'error' | 'excluded' | 'idle';

const SHORT_CATEGORY: Record<string, string> = {
  seo: 'Search',
  accessibility: 'Access',
  technical: 'Tech',
};

export default function App() {
  const { settings, update } = useSettings();
  const [phase, setPhase] = useState<Phase>('loading');
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const initialized = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const runScan = useCallback(async (force = false, ignoreExclusions = false) => {
    setBusy(true);
    setPhase('loading');
    setError(null);
    const response = await sendMessage<{ reportId: string }>({
      type: 'scan',
      force,
      ignoreExclusions,
    });
    if (!mounted.current) return;

    if (!response.ok) {
      setBusy(false);
      setError(response.error);
      setPhase(response.error.code === 'EXCLUDED_SITE' ? 'excluded' : 'error');
      return;
    }

    const next = await getReport(response.data.reportId);
    if (!mounted.current) return;
    if (!next) {
      setBusy(false);
      setError({
        code: 'REPORT_EXPIRED',
        message: 'The scan finished, but its report was not found in session storage.',
      });
      setPhase('error');
      return;
    }
    setReport(next);
    setBusy(false);
    setPhase('ready');
  }, []);

  useEffect(() => {
    if (!settings || initialized.current) return;
    initialized.current = true;

    if (settings.autoScan) {
      void runScan(false);
      return;
    }

    void (async () => {
      const response = await sendMessage<{ reportId: string | null }>({ type: 'cached' });
      if (!mounted.current) return;
      if (!response.ok) {
        setError(response.error);
        setPhase('error');
        return;
      }
      if (!response.data.reportId) {
        setPhase('idle');
        return;
      }
      const cached = await getReport(response.data.reportId);
      if (!mounted.current) return;
      if (cached) {
        setReport(cached);
        setPhase('ready');
      } else {
        setPhase('idle');
      }
    })();
  }, [settings, runScan]);

  const closeToast = useCallback(() => setToast(null), []);

  const handleOpenReport = async () => {
    if (!report) return;
    await openReport(report.id);
    window.close();
  };

  const handleSettings = async () => {
    await browser.runtime.openOptionsPage();
    window.close();
  };

  const errorCopy = error ? (ERROR_COPY[error.code] ?? ERROR_COPY.UNKNOWN) : ERROR_COPY.UNKNOWN;

  return (
    <div className="popup">
      <header className="popup-header">
        <Brand compact />
        <div className="popup-header-actions">
          {phase === 'ready' && report && (
            <>
              <CopyButton
                text={buildBrief(report)}
                iconOnly
                title="Copy summary"
                onCopied={(ok) =>
                  setToast(ok ? 'Summary copied.' : 'Could not copy the summary.')
                }
              />
              <button
                type="button"
                className="icon-btn"
                onClick={() => void runScan(true)}
                disabled={busy}
                title="Rescan this page"
                aria-label="Rescan this page"
              >
                <RefreshIcon size={16} />
              </button>
            </>
          )}
          <ThemeToggle
            theme={settings?.theme ?? 'system'}
            onChange={(theme) => void update({ theme })}
          />
          <button
            type="button"
            className="icon-btn"
            onClick={handleSettings}
            title="PageLens settings"
            aria-label="Open PageLens settings"
          >
            <SettingsIcon size={16} />
          </button>
        </div>
      </header>

      <main className="popup-body">
        {phase === 'loading' && <PopupSkeleton />}

        {phase === 'ready' && report && (
          <>
            <div className="instrument-panel popup-instrument">
              <div className="popup-instrument-head">
                <div className="popup-url">
                  <SiteMark host={report.host} size="sm" />
                  <span className="truncate">{report.host}</span>
                  {report.technical.https && (
                    <span className="popup-lock" title="Secure connection">
                      <LockIcon size={11} />
                    </span>
                  )}
                </div>
                <span className="popup-grade">{report.score.grade}</span>
              </div>
              <div className="popup-instrument-main">
                <ScoreDial
                  score={report.score.total}
                  grade={report.score.grade}
                  size={98}
                  showGrade={false}
                />
                <h1 className="popup-title clamp-2" title={report.title}>
                  {report.title}
                </h1>
              </div>
              <div className="popup-categories">
                {report.score.categories.map((category) => (
                  <span className="popup-category" key={category.id}>
                    {SHORT_CATEGORY[category.id] ?? category.label}
                    <b className="num">{category.score}</b>
                  </span>
                ))}
              </div>
            </div>

            <section className="popup-summary" aria-labelledby="popup-summary-label">
              <div className="popup-section-label">
                <span className="mono-label" id="popup-summary-label">
                  Page summary
                </span>
                <span className="mono-label popup-summary-note">from this page</span>
              </div>
              {report.summary.sentences.length > 0 ? (
                <ul className="popup-summary-list">
                  {report.summary.sentences.slice(0, 2).map((sentence, index) => (
                    <li key={`${index}-${sentence.slice(0, 24)}`}>{sentence}</li>
                  ))}
                </ul>
              ) : (
                <p className="popup-empty-copy">No readable text was found.</p>
              )}
            </section>

            <div className="popup-stats">
              <Stat label="Words" value={report.summary.wordCount.toLocaleString()} />
              <Stat label="Read time" value={`${report.summary.readingTimeMin} min`} />
              <Stat label="Images" value={report.media.images.total.toLocaleString()} />
              <Stat label="Links" value={report.links.total.toLocaleString()} />
            </div>

            <section className="popup-issues" aria-labelledby="popup-issues-label">
              <div className="popup-section-label">
                <span className="mono-label" id="popup-issues-label">
                  {report.topIssues.length > 0 ? 'Problems to fix' : 'Checks'}
                </span>
                <span className="mono-label popup-summary-note">
                  {report.topIssues.length} found
                </span>
              </div>
              {report.topIssues.length > 0 ? (
                <ul className="popup-issue-list">
                  {report.topIssues.slice(0, 2).map((check) => (
                    <li className="popup-issue" key={check.id}>
                      <StatusPill status={check.status} />
                      <div className="popup-issue-copy">
                        <span className="popup-issue-label">{check.label}</span>
                        <span className="popup-issue-detail clamp-2">{check.detail}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="popup-empty-copy popup-all-clear">No problems found.</p>
              )}
            </section>

            <div className="popup-actions">
              <button type="button" className="btn btn-primary" onClick={() => void handleOpenReport()}>
                See full report
                <ExternalLinkIcon size={14} />
              </button>
            </div>

            <p className="popup-meta">
              Scanned {timeAgo(report.scannedAt)} · private, nothing uploaded
            </p>
          </>
        )}

        {phase === 'error' && error && (
          <div className="empty-state popup-state">
            <SpecimenGlyph variant="locked" />
            <h1 className="empty-title">{errorCopy.title}</h1>
            <p className="empty-body">{errorCopy.body}</p>
            <p className="popup-error-detail">{error.message}</p>
            <div className="empty-actions">
              <button type="button" className="btn btn-primary" onClick={() => void runScan(true)}>
                <RefreshIcon size={14} /> Try again
              </button>
              <button type="button" className="btn" onClick={handleSettings}>
                Settings
              </button>
            </div>
            <p className="popup-state-note">{errorCopy.action}</p>
          </div>
        )}

        {phase === 'excluded' && error && (
          <div className="empty-state popup-state">
            <SpecimenGlyph variant="locked" />
            <h1 className="empty-title">This site is blocked</h1>
            <p className="empty-body">
              {error.message} PageLens will not run here unless you change your exclusions.
            </p>
            <div className="empty-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void runScan(true, true)}
              >
                Scan once
              </button>
              <button type="button" className="btn" onClick={handleSettings}>
                Manage sites
              </button>
            </div>
          </div>
        )}

        {phase === 'idle' && (
          <div className="empty-state popup-state">
            <SpecimenGlyph variant="blank" />
            <h1 className="empty-title">Scan this page</h1>
            <p className="empty-body">
              PageLens reads the page only when you ask. It finds the words, links, images,
              accessibility problems, and technical details. Nothing is uploaded.
            </p>
            <div className="empty-actions">
              <button type="button" className="btn btn-primary" onClick={() => void runScan(true)}>
                Scan page
              </button>
              <button type="button" className="btn" onClick={handleSettings}>
                Settings
              </button>
            </div>
            <p className="popup-state-note">Auto-scan is off.</p>
          </div>
        )}
      </main>

      {toast && <Toast message={toast} onClose={closeToast} />}
    </div>
  );
}

function PopupSkeleton() {
  return (
    <div className="popup-skeleton" aria-label="Inspecting page" role="status">
      <div className="popup-skeleton-hero">
        <div className="skeleton" style={{ width: 104, height: 104, borderRadius: '50%' }} />
        <div className="popup-skeleton-copy">
          <div className="skeleton" style={{ width: '45%', height: 10 }} />
          <div className="skeleton" style={{ width: '92%', height: 22, marginTop: 10 }} />
          <div className="skeleton" style={{ width: '68%', height: 22, marginTop: 6 }} />
          <div className="skeleton" style={{ width: '56%', height: 16, marginTop: 12 }} />
        </div>
      </div>
      <div className="skeleton" style={{ width: '100%', height: 12, marginTop: 22 }} />
      <div className="skeleton" style={{ width: '94%', height: 12, marginTop: 8 }} />
      <div className="skeleton" style={{ width: '80%', height: 12, marginTop: 8 }} />
      <div className="popup-skeleton-stats">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="skeleton" style={{ height: 34 }} />
        ))}
      </div>
      <p className="popup-scanning mono-label">
        <LensIcon size={11} /> Reading the page…
      </p>
    </div>
  );
}
