# PageLens

A local, private page inspector for Chrome. Open a page, click PageLens, and get a field report: what the page is about, how it is structured, what search engines and screen readers will see, where its links go, what it loads, and what is worth fixing.

No account. No server. No analytics. No network requests from the extension itself.

![The PageLens report](docs/screenshots/report-top.png)

| Popup | Settings |
| --- | --- |
| ![The PageLens popup](docs/screenshots/popup.png) | ![The PageLens options page](docs/screenshots/options-top.png) |

| Dark mode | First run |
| --- | --- |
| ![The PageLens report in dark mode](docs/screenshots/report-dark.png) | ![The PageLens welcome page](docs/screenshots/welcome.png) |

| Empty state | Blocked site |
| --- | --- |
| ![The PageLens empty state](docs/screenshots/popup-idle.png) | ![The PageLens blocked-site state](docs/screenshots/popup-blocked.png) |

The interface is built as a small optical inspection instrument: cool mineral paper, ink, one signal orange, a tick dial for the score, flat ruled sheets instead of floating cards, and a hand-authored page-specimen illustration. Type is Archivo for the interface and IBM Plex Mono for measurements. All visuals are local SVG/CSS. Before captures are in `docs/unslop/`; current captures are in `docs/screenshots/`.

![Popup before and after the redesign](docs/unslop/popup-before-after.png)

---

## What it inspects

- **Overview** - a 0-100 page score, a short summary from the page's own sentences, identity facts (site, author, dates, language, generator), quick stats, and the top fixes.
- **Content** — word count, reading time, readability estimate, keyword and phrase frequency, heading outline, paragraph/list/table counts.
- **Search & sharing** - title and description with length meters, canonical, robots, viewport, language, hreflang, Open Graph/Twitter tags, JSON-LD types, and schema facts (article, product, breadcrumb, FAQ, organization).
- **Accessibility** — alt coverage, form labels, link and button names, heading order, iframe titles, positive tabindex, duplicate IDs, and caption tracks.
- **Links** - internal/external totals, outside sites, no-follow, empty links, jump/email/phone links, and a sampled link table.
- **Media** — images, missing alt text, decorative and lazy images, tracking pixels, formats, iframes, video, and fonts. No thumbnails are loaded.
- **Technical** — single-run TTFB/FCP/DOMContentLoaded/load timings, reported bytes, DOM size, document type/charset/rendering mode, scripts, stylesheets, forms, third-party hosts, likely trackers, HTTPS/mixed content, insecure forms, cookies/localStorage counts, and detected framework/CMS markers.
- **All data** - the complete report as JSON, all meta tags, structured data, and scan-limit notes.
- **Selection** — right-click selected text to get a separate word count, reading time, keywords, and two-sentence summary alongside the page report.

Click **Show** beside a finding to scroll to the element on the live page and flash an outline. No persistent content script is involved.

---

## Quick start

```bash
npm install
npm run dev
```

WXT opens a development browser with the extension loaded. If it does not (see the Chrome 137 note below), enable **Developer mode** at `chrome://extensions`, choose **Load unpacked**, and select `.output/chrome-mv3-dev`.

For a production build:

```bash
npm run build
```

Then load `.output/chrome-mv3` as an unpacked extension. Package it for the Chrome Web Store with:

```bash
npm run zip
```

The ZIP is written to `.output/`.

### How to use it

1. Open any normal `http://` or `https://` page.
2. Click the PageLens toolbar icon, or press **Alt+Shift+L** to scan and jump straight to the full report.
3. Right-click a page or selected text for the two context-menu actions.
4. Open **Settings** from the popup for theme, auto-scan, summary length, badge, history, and excluded sites.

Chrome's own pages, `chrome://` URLs, the Chrome Web Store, PDFs, `view-source:`, and local files (unless file access is enabled) cannot be inspected. PageLens explains those cases instead of failing silently.

---

## How it works

```
Toolbar click / Alt+Shift+L / context menu
                  │
                  ▼
        Popup (React) ── typed message ──► Service worker
              ▲                              │
              │ report id                    │ activeTab + scripting
              │                              ▼
        Session storage ◄──── extract page DOM + analyze
              ▲                              │
              │                              └── badge score
        Report tab (React) ── highlight ──► live page
```

### 1. The service worker owns the work

`entrypoints/background.ts` is an MV3 service worker. It registers all listeners synchronously (required in MV3), then does the slow work inside async handlers:

- `runtime.onMessage` — the typed request router.
- `runtime.onInstalled` / `runtime.onStartup` — context menus, pruning, first-run welcome.
- `commands.onCommand` — the `open-report` shortcut.
- `contextMenus.onClicked` — inspect page or selection.
- `tabs.onUpdated` / `tabs.onRemoved` — clear per-tab cache and badge on navigation/close.

It holds **no state that must survive** in module globals. A service worker can stop at any time; the cache lives in `storage.session`, so reopening the popup or report still works after suspension.

### 2. `activeTab`, not host permissions

The production manifest declares (abridged):

```json
{
  "manifest_version": 3,
  "name": "PageLens — Page Inspector",
  "permissions": ["activeTab", "scripting", "storage", "contextMenus"],
  "background": { "service_worker": "background.js" },
  "action": {
    "default_title": "Inspect this page with PageLens",
    "default_popup": "popup.html"
  },
  "commands": {
    "open-report": {
      "suggested_key": { "default": "Alt+Shift+L" },
      "description": "Scan the current page and open the full PageLens report"
    }
  },
  "options_ui": { "page": "options.html", "open_in_tab": true }
}
```

There is **no `host_permissions` entry and no declared content script**. `activeTab` grants temporary access to the active tab only after a real user gesture: the toolbar click, the keyboard command, or the context-menu action. The grant ends when the tab navigates or closes. That is why Chrome shows a narrow access warning rather than “read all your data on all websites.”

| Permission | Why it exists |
| --- | --- |
| `activeTab` | Temporary, gesture-scoped access to the one tab being inspected. |
| `scripting` | Runs the single extraction function in that tab. |
| `storage` | Settings in `storage.sync`, history in `storage.local`, reports in `storage.session`. |
| `contextMenus` | The “Inspect page” and “Analyze selection” right-click actions. |

`tabs` is **not** requested. The worker gets the active tab's id from `tabs.query`, then gets the URL/title from the `activeTab` grant. If a rescan is launched from an already-open report, the grant usually still exists; if the page navigated, PageLens asks you to scan again.

WXT's development manifest may add helper permissions for its reload loop. Always audit the **production** manifest in `.output/chrome-mv3/manifest.json` — that is the contract Chrome reviews.

### 3. On-demand injection, not a content script

`lib/extract-page.ts` exports one function, `extractPageSnapshot`, which is serialized and injected with `chrome.scripting.executeScript({ func, args })`.

Because Chrome serializes the function with `Function.prototype.toString()`, it **cannot reference imports, module constants, or outer closures**. All helpers live inside the function. That is the central constraint of this pattern:

- The function runs in the page's **isolated world**: it sees the DOM and `performance` entries, but not page JavaScript globals.
- It returns plain serializable data only.
- It reads the full DOM, but uses visible text and skips headings, navigation, asides, forms, and hidden nodes when building the content summary.
- It caps text, links, images, headings, meta tags, JSON-LD, and scripts, and records `truncation` notes rather than hanging on enormous pages.
- The worker wraps injection in a 15-second timeout.

The extractor is synchronous and single-pass. Page data is never sent anywhere; it is turned into a `Report` in the worker, then stored in session storage.

### 4. Small messages, storage as the data channel

`lib/messaging.ts` defines the request/response contract:

```ts
type ScanRequest = {
  type: 'scan';
  tabId?: number;
  force?: boolean;
  ignoreExclusions?: boolean;
  selection?: string;
};
```

The worker returns `{ ok: true, data: { reportId } }` or `{ ok: false, error: { code, message } }`. The popup/report then reads the report from `storage.session` by id. This keeps messages small and means the data survives service-worker restarts.

Errors are typed (`RESTRICTED_PAGE`, `NO_HOST_ACCESS`, `SCAN_TIMEOUT`, `PAGE_NAVIGATED`, `EXCLUDED_SITE`, `REPORT_EXPIRED`, etc.) and mapped to human instructions in `ERROR_COPY`.

The listener validates the sender: only extension pages (`sender.url` starts with the extension origin) may send requests. There is no `externally_connectable` surface.

### 5. Three storage areas, three jobs

| Area | Contents | Lifetime |
| --- | --- | --- |
| `storage.sync` | Theme, auto-scan, badge, summary length, history toggle, excluded domains | Synced by Chrome |
| `storage.local` | Optional history: title, host, path, score, timestamp | Until cleared |
| `storage.session` | Full reports, keyed by id, plus a tab→report index | Cleared by Chrome; PageLens also expires after 30 minutes |

History strips query strings and fragments before saving, so tokens and search parameters do not land in the list. Reports contain derived counts, short excerpts, URLs, and metadata — not the page's full text. Cookie and storage counts are counts only; values are never stored.

### 6. Local assets, strict CSP

- React, the extractor, and all styles are bundled by Vite.
- Fonts are local WOFF2 files in `public/fonts/` with their OFL licenses. No Google Fonts request.
- The report does not load remote images, favicons, or social preview images. The site marker is a generated barcode tag; the Open Graph image is shown as a URL.
- No `eval`, no remote code, no inline scripts. Extension pages use the MV3 default CSP.
- Page strings are rendered through React, never through `dangerouslySetInnerHTML`. External URLs are filtered to `http`/`https` before becoming links.

### 7. The Chrome surfaces

- **Popup** (`entrypoints/popup/`) — compact overview, copy brief, rescan, settings.
- **Report** (`entrypoints/report/`) — full dossier with a sticky section rail, exports, print styles, and highlight-on-page.
- **Options** (`entrypoints/options/`) — settings, history, exclusions, permission/privacy explanation, shortcuts.
- **Welcome** (`entrypoints/welcome/`) — opens once on install.
- **Action badge** — score for the scanned tab, cleared on navigation.
- **Command** — `Alt+Shift+L` scans and opens the report.
- **Context menus** — page and selection.
- **Session cache** — 45 seconds per tab; the report survives worker suspension.

---

## The scan pipeline

1. **Gesture** — popup opens, shortcut fires, or context menu is clicked. Chrome grants `activeTab`.
2. **Checks** — the worker rejects restricted URLs, file URLs without access, and excluded domains before injecting.
3. **Extract** — `extractPageSnapshot` returns a capped `PageSnapshot`.
4. **Analyze** — pure functions in `lib/analyze/` build checks, score categories, keywords, phrases, readability, and a summary.
5. **Cache** — the report is saved in `storage.session`, the tab index points at it, and the badge is set.
6. **Render** — popup and report read the report by id. “Show” sends a second `scripting.executeScript` that scrolls to a stored CSS selector and flashes an outline for 2.6 seconds.

The extraction and analysis layers are separate on purpose: extraction touches the browser DOM; analysis is pure and unit-testable. The injector can only be tested in a real browser, which is why the repo has both unit tests and a Playwright smoke harness.

---

## Scoring

PageLens calls the result a **page score**, not an SEO score:

- Search & sharing - 40%
- Accessibility — 35%
- Technical - 25%

Each rule is `OK`, `Review`, `Fix`, or `Not checked`. OK earns full weight, Review earns half, Fix earns none; N/A checks are removed from the denominator. Problems and reviews are sorted by severity and weight into **Problems to fix**.

This is a transparent heuristic for this build. It is **not** a Google ranking factor, a Lighthouse score, or an axe result. The rules and weights are visible in the report and in `lib/analyze/checks.ts`.

---

## Project map

```
entrypoints/
  background.ts          MV3 service worker and message router
  popup/                 compact React report
  report/                full report, sections, exports
  options/               settings, history, exclusions
  welcome/               first-run onboarding
lib/
  extract-page.ts        self-contained injected extractor
  analyze/               checks, score, summary, report builder
  storage.ts             sync/local/session helpers
  messaging.ts           typed messages, error copy, report URLs
  report-format.ts       brief/Markdown/JSON/date formatting
  types.ts               snapshot, report, settings, contracts
components/              shared React UI
styles/                  tokens, base, shared components
tests/                   fixtures + Vitest suites
scripts/
  smoke.mjs              Playwright end-to-end smoke
  generate-icons.mjs     PNG icon set from public/icon/icon.svg
public/
  fonts/                 local WOFF2 + OFL licenses
  icon/                  generated PNGs + SVG source
```

---

## Development

```bash
npm run compile     # TypeScript, no emit
npm test            # Vitest: 26 tests across summary, analysis, URL helpers, formatting, extraction
npm run build       # production MV3 build
npm run smoke       # Playwright smoke against a temporary host-permission copy (run after build)
npm run zip         # Chrome Web Store ZIP
npm run icons       # regenerate PNGs from the SVG source
```

`npm run smoke` needs Playwright's Chromium once:

```bash
npx playwright install chromium
```

The smoke run writes screenshots to `docs/screenshots/`.

### What the tests cover

- Extractive summary selection, short-page fallback, no-punctuation fallback, non-English labeling.
- SEO/accessibility/technical checks on a healthy fixture and a deliberately broken fixture.
- Score weighting, Review half-credit, N/A exclusion, category math.
- Title/description boundaries, missing images, selection summaries.
- URL/exclusion helpers, query stripping, safe link filtering, byte/time formatting.
- Report brief/Markdown/JSON output.
- Extractor behavior in happy-dom: metadata, canonical, icons, images, JSON-LD, invalid JSON-LD, selection.

### What the smoke test covers

`npm run smoke` loads the production build in Playwright's bundled Chromium, scans a fixture page, and drives:

- popup → full report → the report's `Show` action → highlight outline on the live page
- options page and welcome page rendering
- zero console errors

Playwright cannot click Chrome's toolbar or trigger a global extension command. To exercise the same built code without a toolbar gesture, the smoke script copies `.output/chrome-mv3` to a temp directory and adds a single `https://example.test/*` host permission **to that copy only**. The script asserts that the production manifest still has **no host permissions and no content scripts**. This is a test harness, not a shipping change.

The real `activeTab` flow should still be checked manually after loading `.output/chrome-mv3`:

1. Open a normal article page and click the toolbar icon. It should scan.
2. Use **Alt+Shift+L** and confirm the report opens.
3. Right-click selected text and choose **Analyze selection**.
4. Open `chrome://extensions` and click the icon. It should show the restricted-page state, not an exception.
5. Scan a page, navigate it, and confirm the badge/cache clear.
6. Add a domain to exclusions and confirm PageLens refuses before injecting.
7. Open a report, click **Show**, and confirm the page scrolls and flashes the element.
8. Restart the service worker from `chrome://extensions` → *service worker* and reopen the popup. The session cache should still work.
9. Set history off, scan, and confirm no new entry appears.
10. Rescan from the report after a few minutes; the report should update and the URL id should change.

### Chrome 137+ development note

Chrome-branded builds ignore `--load-extension` from Chrome 137. WXT may therefore open a browser without the extension. Use Chromium or Chrome for Testing for the automated loop, or load the unpacked `.output/chrome-mv3-dev` directory manually while `npm run dev` is running. The production build is unaffected.

### Known limitations

- Cross-origin iframe contents are counted, not read. Closed shadow DOM is not traversed.
- Timings are post-hoc browser `performance` data from one run, not lab measurements. LCP and CLS would require an early observer; PageLens intentionally does not inject on page load.
- The reported byte total can be incomplete for cross-origin resources without `Timing-Allow-Origin`.
- The summary is **extractive**, not abstractive. It picks the page's own sentences; it can inherit boilerplate on pages with poor structure.
- Keyword filtering is tuned for English. Other languages still get frequency counts and a local summary, but no English stopword filtering.
- The score is a heuristic. There is no AI, external API, WHOIS, traffic, backlink, or company data.
- PDFs, `chrome://` pages, the Web Store, and file URLs without file access cannot be scanned.
- The popup is intentionally capped at Chrome's 600px height. Its header keeps copy/rescan/settings; the report holds the full detail.

---

## Publishing checklist

- [ ] `npm run compile`, `npm test`, `npm run build`, `npm run smoke`.
- [ ] Audit `.output/chrome-mv3/manifest.json`: four permissions, no host permissions, no content scripts, `options_ui.open_in_tab`.
- [ ] Load the production build in stable Chrome and run the manual activeTab checklist above.
- [ ] Update `package.json` version; rebuild and re-zip.
- [ ] Store listing: single purpose (“inspect the page you are viewing”), permission justifications, and a privacy statement.
- [ ] Data disclosure: **no data collected or transmitted**. No analytics, no remote requests, no account.
- [ ] Screenshots at the store's required sizes; the 128px icon is in `public/icon/128.png`. Add a 440×280 promo tile if desired.
- [ ] Explain `activeTab` in review notes: access is granted per-tab by the click/shortcut/context menu and revoked on navigation. `scripting` runs one bounded extractor; there is no persistent content script.
- [ ] Test on a clean Chrome profile, including the first-run welcome page and the options page.
- [ ] `npm run zip`, upload the ZIP, and keep the source tag/version aligned.

---

## What I would build next

- A side-panel view for keeping the report open beside the page.
- An optional, explicitly configured AI summary using the extracted brief (the local summarizer already has a clean interface).
- Early LCP/CLS observation behind an opt-in content script for pages you choose.
- Reader mode / clean Markdown export from the extracted main content.
- Firefox packaging and `_locales` i18n.
- More fixture pages: product schema, documentation, no-metadata page, iframe-heavy page, RTL page.

---

## Fonts and credits

- **Archivo** and **IBM Plex Mono**, both SIL Open Font License. The WOFF2 files and licenses are in `public/fonts/`.
- Icons and the page-specimen illustration are hand-authored inline SVG; there is no icon or image library at runtime.
- The PageLens mark is authored as `public/icon/icon.svg` and rasterized by `scripts/generate-icons.mjs`.

Built with [WXT](https://wxt.dev), React, TypeScript, and the standard Manifest V3 platform.
