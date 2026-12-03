import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { browser } from 'wxt/browser';

import { Brand } from '@/components/Brand';
import { CopyButton } from '@/components/CopyButton';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Toast } from '@/components/Toast';
import { Toggle } from '@/components/Toggle';
import { useSettings } from '@/components/useSettings';
import {
  CheckIcon,
  ExternalLinkIcon,
  MoonIcon,
  MonitorIcon,
  RefreshIcon,
  SunIcon,
  TrashIcon,
} from '@/components/icons';
import { SUMMARY_SENTENCE_OPTIONS, HISTORY_LIMIT } from '@/lib/constants';
import { formatDate, timeAgo } from '@/lib/report-format';
import {
  clearHistory,
  clearSessionReports,
  getHistory,
  removeHistoryEntry,
  watchHistory,
} from '@/lib/storage';
import type { HistoryEntry, Settings } from '@/lib/types';
import { normalizeHost } from '@/lib/url';

const THEMES: Array<{
  value: Settings['theme'];
  label: string;
  description: string;
  icon: typeof SunIcon;
}> = [
  { value: 'system', label: 'System', description: 'Match Chrome', icon: MonitorIcon },
  { value: 'light', label: 'Light', description: 'Mineral paper', icon: SunIcon },
  { value: 'dark', label: 'Dark', description: 'Ink and orange', icon: MoonIcon },
];

function scoreTone(score: number): string {
  if (score >= 90) return 'score-tone-ok';
  if (score >= 75) return 'score-tone-good';
  if (score >= 60) return 'score-tone-warn';
  return 'score-tone-bad';
}

function SettingSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const sectionId = `setting-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <section className="settings-section" aria-labelledby={sectionId}>
      <div className="settings-section-head">
        <div>
          <h2 className="settings-title" id={sectionId}>
            {title}
          </h2>
          {description && <p className="settings-description">{description}</p>}
        </div>
      </div>
      <div className="settings-section-body">{children}</div>
    </section>
  );
}

export default function App() {
  const { settings, update } = useSettings();
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [excludedInput, setExcludedInput] = useState('');
  const [excludedError, setExcludedError] = useState('');
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [confirmClearCache, setConfirmClearCache] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const version = useMemo(() => browser.runtime.getManifest().version, []);

  useEffect(() => {
    let alive = true;
    void getHistory().then((next) => {
      if (alive) setHistory(next);
    });
    const unsubscribe = watchHistory((next) => setHistory(next));
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!confirmClearHistory) return;
    const timer = window.setTimeout(() => setConfirmClearHistory(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmClearHistory]);

  useEffect(() => {
    if (!confirmClearCache) return;
    const timer = window.setTimeout(() => setConfirmClearCache(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmClearCache]);

  if (!settings) {
    return (
      <div className="options-page">
        <header className="options-topbar">
          <Brand />
        </header>
        <main className="options-main">
          <div className="settings-loading" role="status" aria-label="Loading settings">
            <div className="skeleton" style={{ width: 220, height: 42 }} />
            <div className="skeleton" style={{ width: '100%', height: 180, marginTop: 24 }} />
            <div className="skeleton" style={{ width: '100%', height: 180, marginTop: 16 }} />
          </div>
        </main>
      </div>
    );
  }

  const addExcluded = async (event: FormEvent) => {
    event.preventDefault();
    const normalized = normalizeHost(excludedInput);
    if (!normalized || !/^[a-z0-9.-]+$/.test(normalized)) {
      setExcludedError('Enter a hostname such as example.com or *.example.com.');
      return;
    }
    if (settings.excludedDomains.includes(normalized)) {
      setExcludedError('That domain is already excluded.');
      return;
    }
    setExcludedError('');
    setExcludedInput('');
    await update({
      excludedDomains: [...settings.excludedDomains, normalized].sort((a, b) =>
        a.localeCompare(b),
      ),
    });
    setToast(`${normalized} excluded. PageLens will not inject there.`);
  };

  const removeExcluded = async (domain: string) => {
    await update({
      excludedDomains: settings.excludedDomains.filter((item) => item !== domain),
    });
  };

  const handleRemoveHistory = async (id: string) => {
    await removeHistoryEntry(id);
    setHistory((current) => current.filter((entry) => entry.id !== id));
  };

  const handleClearHistory = async () => {
    if (!confirmClearHistory) {
      setConfirmClearHistory(true);
      return;
    }
    await clearHistory();
    setHistory([]);
    setConfirmClearHistory(false);
    setToast('Local history cleared.');
  };

  const handleClearCache = async () => {
    if (!confirmClearCache) {
      setConfirmClearCache(true);
      return;
    }
    await clearSessionReports();
    setConfirmClearCache(false);
    setToast('Cached reports cleared. Open reports will show an expired state.');
  };

  return (
    <div className="options-page">
      <header className="options-topbar">
        <Brand />
        <div className="options-topbar-actions">
          <span className="mono-label">v{version}</span>
          <ThemeToggle
            theme={settings.theme}
            onChange={(theme) => void update({ theme })}
          />
        </div>
      </header>

      <main className="options-main">
        <div className="options-intro">
          <h1 className="options-title">Settings</h1>
          <p className="options-lede">
            Choose how PageLens scans, remembers, and looks. Changes save automatically on this
            device.
          </p>
        </div>

        <SettingSection
          title="Appearance"
          description="Light, dark, or follow Chrome. The look applies everywhere."
        >
          <div className="theme-picker" role="group" aria-label="Theme">
            {THEMES.map((theme) => {
              const Icon = theme.icon;
              return (
                <button
                  type="button"
                  key={theme.value}
                  className={`theme-option${settings.theme === theme.value ? ' theme-option-active' : ''}`}
                  onClick={() => void update({ theme: theme.value })}
                  aria-pressed={settings.theme === theme.value}
                >
                  <Icon size={18} />
                  <span className="theme-option-label">{theme.label}</span>
                  <span className="theme-option-description">{theme.description}</span>
                  {settings.theme === theme.value && <CheckIcon size={13} className="theme-check" />}
                </button>
              );
            })}
          </div>
        </SettingSection>

        <SettingSection
          title="Scanning"
          description="These settings control what happens after you click PageLens."
        >
          <div className="setting-rows">
            <Toggle
              label="Scan when the popup opens"
              description="Turn this off to press Scan yourself."
              checked={settings.autoScan}
              onChange={(autoScan) => void update({ autoScan })}
            />
            <Toggle
              label="Show the score on the icon"
              description="Adds the page score to the PageLens toolbar icon."
              checked={settings.showBadge}
              onChange={(showBadge) => void update({ showBadge })}
            />
            <div className="setting-row">
              <div className="setting-row-copy">
                <span className="toggle-label">Summary length</span>
                <span className="toggle-description">
                  How many sentences to show in the short summary. Four is a good default for
                  most pages.
                </span>
              </div>
              <select
                className="select"
                value={settings.summarySentences}
                onChange={(event) =>
                  void update({ summarySentences: Number(event.target.value) })
                }
                aria-label="Summary sentence count"
              >
                {SUMMARY_SENTENCE_OPTIONS.map((count) => (
                  <option key={count} value={count}>
                    {count} sentences
                  </option>
                ))}
              </select>
            </div>
          </div>
        </SettingSection>

        <SettingSection
          title="History & privacy"
          description="Reports last 30 minutes. History is optional and stays on this device."
        >
          <div className="setting-rows">
            <Toggle
              label="Keep scan history"
              description="Saves the title, host, score, and time. Search terms and URL values are removed."
              checked={settings.saveHistory}
              onChange={(saveHistory) => void update({ saveHistory })}
            />
          </div>

          <div className="history-block">
            <div className="history-head">
              <div>
                <span className="mono-label">Recent scans</span>
                <span className="history-count">
                  {history.length} of {HISTORY_LIMIT} · saved on this device
                </span>
              </div>
              <div className="history-actions">
                {history.length > 0 && (
                  <button
                    type="button"
                    className={`btn btn-sm${confirmClearHistory ? ' btn-danger' : ''}`}
                    onClick={() => void handleClearHistory()}
                  >
                    <TrashIcon size={12} />
                    {confirmClearHistory ? 'Confirm clear' : 'Clear history'}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => void handleClearCache()}
                >
                  <RefreshIcon size={12} />
                  {confirmClearCache ? 'Confirm cache clear' : 'Clear reports'}
                </button>
              </div>
            </div>

            {history.length > 0 ? (
              <div className="history-list">
                {history.map((entry) => (
                  <div className="history-row" key={entry.id}>
                    <span className={`history-score mono ${scoreTone(entry.score)}`}>
                      {entry.score}
                    </span>
                    <div className="history-copy">
                      <span className="history-title">{entry.title}</span>
                      <span className="history-meta mono">
                        {entry.host}
                        {entry.path !== '/' ? entry.path : ''} · {timeAgo(entry.scannedAt)}
                      </span>
                    </div>
                    <div className="history-row-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => void browser.tabs.create({ url: entry.url })}
                        title={`Open ${entry.host}`}
                        aria-label={`Open ${entry.host}`}
                      >
                        <ExternalLinkIcon size={13} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => void handleRemoveHistory(entry.id)}
                        title="Remove from history"
                        aria-label={`Remove ${entry.title} from history`}
                      >
                        <TrashIcon size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="settings-empty">
                {settings.saveHistory
                  ? 'No scans yet. Open a page and click PageLens to start.'
                  : 'History is off. Turn it on above if you want a local record of scores.'}
              </p>
            )}
            <p className="settings-note">
              History keeps only the title, host, score, and time. It does not keep page text or URL
              values. Clearing it does not clear the current report.
            </p>
          </div>
        </SettingSection>

        <SettingSection
          title="Excluded sites"
          description="PageLens will not scan these sites. Subdomains are included."
        >
          <form className="excluded-form" onSubmit={(event) => void addExcluded(event)}>
            <label className="sr-only" htmlFor="excluded-domain">
              Add an excluded hostname
            </label>
            <input
              id="excluded-domain"
              className="text-input"
              value={excludedInput}
              onChange={(event) => {
                setExcludedInput(event.target.value);
                setExcludedError('');
              }}
              placeholder="example.com or *.example.com"
              autoComplete="off"
              spellCheck={false}
            />
            <button type="submit" className="btn">
              Exclude
            </button>
          </form>
          {excludedError && <p className="inline-error">{excludedError}</p>}
          {settings.excludedDomains.length > 0 ? (
            <div className="excluded-list">
              {settings.excludedDomains.map((domain) => (
                <span className="excluded-chip" key={domain}>
                  <span className="mono">{domain}</span>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => void removeExcluded(domain)}
                    title={`Remove ${domain}`}
                    aria-label={`Remove ${domain} from exclusions`}
                  >
                    <TrashIcon size={11} />
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="settings-empty">
              No blocked sites yet. PageLens still needs a click on the page before it can read
              anything.
            </p>
          )}
        </SettingSection>

        <SettingSection
          title="Permissions"
          description="PageLens asks for the smallest set of permissions it can use. It has no broad site access."
        >
          <div className="permissions-table">
            <div className="permission-row">
              <span className="mono permission-name">activeTab</span>
              <span>
                Temporary access to one tab after you click PageLens, use the shortcut, or use
                the right-click menu.
              </span>
            </div>
            <div className="permission-row">
              <span className="mono permission-name">scripting</span>
              <span>Runs one scan in that tab. No permanent content script is installed.</span>
            </div>
            <div className="permission-row">
              <span className="mono permission-name">storage</span>
              <span>Saves settings, optional history, and temporary reports.</span>
            </div>
            <div className="permission-row">
              <span className="mono permission-name">contextMenus</span>
              <span>Adds the two right-click actions.</span>
            </div>
          </div>
          <div className="privacy-callout">
            <span className="mono-label">What it never does</span>
            <ul className="plain-list">
              <li>No uploads, analytics, accounts, or remote code.</li>
              <li>No reading other tabs or browser pages.</li>
              <li>No cookie or storage values saved; no passwords or form data.</li>
              <li>No full page text saved; only a short summary and counts.</li>
            </ul>
          </div>
        </SettingSection>

        <SettingSection
          title="Shortcuts"
          description="Use the keyboard to inspect without reaching for the toolbar."
        >
          <div className="shortcut-grid">
            <div className="shortcut-row">
              <span className="shortcut-keys">
                <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>L</kbd>
              </span>
              <span>Scan the current page and open the full report.</span>
            </div>
            <div className="shortcut-row">
              <span className="shortcut-keys">
                <span className="shortcut-pill mono">Toolbar</span>
              </span>
              <span>Click the PageLens toolbar icon to open the popup and scan the active page.</span>
            </div>
          </div>
          <p className="settings-note">
            Chrome may assign a different key if one is already taken. Change shortcuts at{' '}
            <span className="mono">chrome://extensions/shortcuts</span>.
          </p>
          <div className="settings-inline-actions">
            <CopyButton
              text="chrome://extensions/shortcuts"
              label="Copy shortcut page link"
              className="btn-sm"
              onCopied={(ok) => setToast(ok ? 'Shortcut URL copied.' : 'Could not copy.')}
            />
          </div>
        </SettingSection>

        <SettingSection
          title="About the score"
          description="PageLens adds up its own checks. It is not Google, Lighthouse, or axe."
        >
          <div className="about-grid">
            <div>
              <span className="mono-label">Weights</span>
              <ul className="plain-list">
                <li>Search & sharing: 40%</li>
                <li>Accessibility: 35%</li>
                <li>Technical: 25%</li>
              </ul>
            </div>
            <div>
              <span className="mono-label">How it works</span>
              <p className="settings-note">
                Each check is OK, Review, Fix, or Not checked. OK earns full weight, Review earns
                half, Fix earns none. Every rule is listed in the report.
              </p>
            </div>
          </div>
          <p className="settings-signature">
            PageLens v{version} · page inspector · no uploads, no remote assets.
          </p>
        </SettingSection>
      </main>

      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </div>
  );
}
