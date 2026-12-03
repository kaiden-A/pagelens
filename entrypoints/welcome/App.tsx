import { browser } from 'wxt/browser';

import { Brand } from '@/components/Brand';
import { SpecimenIllustration } from '@/components/SpecimenIllustration';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useSettings } from '@/components/useSettings';
import { CloseIcon, SettingsIcon } from '@/components/icons';
import { closeCurrentTab } from '@/lib/tabs';

const STEPS = [
  {
    number: '1',
    title: 'Pin PageLens',
    body: 'Click the puzzle icon in Chrome’s toolbar, then pin PageLens so it stays visible.',
  },
  {
    number: '2',
    title: 'Open a normal page',
    body: 'Go to any website. Chrome’s own pages, the Web Store, and PDFs can’t be read.',
  },
  {
    number: '3',
    title: 'Click the icon',
    body: 'The popup shows the page score, a short summary, and the problems worth fixing.',
  },
];

export default function App() {
  const { settings, update } = useSettings();
  return (
    <div className="welcome-page">
      <header className="welcome-topbar">
        <Brand />
        <div className="welcome-topbar-actions">
          <span className="mono-label">works on one page at a time</span>
          <ThemeToggle
            theme={settings?.theme ?? 'system'}
            onChange={(theme) => void update({ theme })}
          />
        </div>
      </header>

      <main className="welcome-main">
        <section className="welcome-hero">
          <div className="welcome-hero-copy">
            <span className="mono-label">Page inspector for Chrome</span>
            <h1 className="welcome-title">See what a page is made of.</h1>
            <p className="welcome-lede">
              PageLens reads the page you’re on and gives you a clear report: what it says, how it
              is built, what search and screen readers see, and what needs fixing. It runs only
              when you ask, and nothing is uploaded.
            </p>
            <div className="welcome-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void browser.runtime.openOptionsPage()}
              >
                <SettingsIcon size={14} /> Settings
              </button>
              <button type="button" className="btn" onClick={() => void closeCurrentTab()}>
                <CloseIcon size={14} /> Close tab
              </button>
            </div>
            <p className="welcome-shortcut">
              Shortcut: <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>L</kbd> scans and opens the report.
            </p>
          </div>

          <div className="welcome-plate">
            <div className="welcome-plate-head">
              <span className="mono-label">how a scan looks</span>
              <span className="mono-label">live page · local only</span>
            </div>
            <SpecimenIllustration />
          </div>
        </section>

        <section className="welcome-steps" aria-labelledby="welcome-steps-title">
          <div className="welcome-section-head">
            <span className="mono-label">Start here</span>
            <h2 className="welcome-section-title" id="welcome-steps-title">
              Three steps.
            </h2>
          </div>
          <div className="steps-grid">
            {STEPS.map((step) => (
              <div className="step" key={step.number}>
                <span className="step-number mono">{step.number}</span>
                <h3 className="step-title">{step.title}</h3>
                <p className="step-body">{step.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="welcome-bottom">
          <div className="welcome-permissions">
            <span className="mono-label">What it asks for</span>
            <div className="permission-pills">
              <span className="tag">activeTab</span>
              <span className="tag">scripting</span>
              <span className="tag">storage</span>
              <span className="tag">contextMenus</span>
              <span className="tag tag-accent">no broad site access</span>
            </div>
            <p>
              Chrome gives PageLens access to one tab only after you click the icon, use the
              shortcut, or choose it from the right-click menu. It does not run in the background
              and cannot read your other tabs.
            </p>
          </div>

          <div className="welcome-checks">
            <span className="mono-label">What you get</span>
            <ul>
              <li>A short summary and page score</li>
              <li>Search and link-preview details</li>
              <li>Accessibility problems, links, and images</li>
              <li>Reading time, word count, and heading structure</li>
              <li>Page size, scripts, forms, and security details</li>
            </ul>
            <button
              type="button"
              className="welcome-link"
              onClick={() => void browser.runtime.openOptionsPage()}
            >
              See settings and permissions
            </button>
          </div>
        </section>
      </main>

      <footer className="welcome-footer">
        <span className="mono-label">PageLens</span>
        <span>No account. No uploads. Reports clear when Chrome closes.</span>
      </footer>
    </div>
  );
}
