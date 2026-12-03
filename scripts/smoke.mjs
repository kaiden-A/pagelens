import { chromium } from 'playwright';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const root = process.cwd();
const productionExtension = path.resolve(root, '.output', 'chrome-mv3');
const screenshotsDir = path.resolve(root, 'docs', 'screenshots');
const tempRoot = await mkdtemp(path.join(os.tmpdir(), 'pagelens-smoke-'));
const smokeExtension = path.join(tempRoot, 'extension');
const userDataDir = path.join(tempRoot, 'profile');
const errors = [];

const ARTICLE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>A practical guide to growing a small garden</title>
<meta name="description" content="A calm, practical guide to planning a small garden, choosing soil, and timing your planting through the year." />
<meta name="author" content="Ada Green" />
<meta name="theme-color" content="#f4f1e8" />
<meta property="og:title" content="A practical guide to growing a small garden" />
<meta property="og:description" content="A calm, practical guide to planning a small garden, choosing soil, and timing your planting through the year." />
<meta property="og:image" content="https://example.test/cover.svg" />
<meta property="og:site_name" content="Field Notes" />
<meta property="og:type" content="article" />
<meta property="article:published_time" content="2026-03-02T09:00:00Z" />
<link rel="canonical" href="https://example.test/article" />
<link rel="icon" href="https://example.test/favicon.svg" />
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Article","headline":"A practical guide to growing a small garden","author":{"@type":"Person","name":"Ada Green"},"datePublished":"2026-03-02T09:00:00Z","publisher":{"@type":"Organization","name":"Field Notes"}}</script>
<script src="/app.js" defer></script>
<script async src="https://cdn.example.com/analytics.js"></script>
<script async src="https://cdn.example.com/gtag/js"></script>
<style>
  body { font: 18px/1.6 Georgia, serif; max-width: 720px; margin: 40px auto; color: #222; }
  h1, h2, h3 { line-height: 1.15; }
  img { max-width: 100%; height: auto; }
  nav a { margin-right: 12px; }
  aside { border-left: 2px solid #c60; padding-left: 16px; }
</style>
</head>
<body>
<header><nav><a href="/">Home</a><a href="/guides">Guides</a><a href="/about">About</a></nav></header>
<main>
<article>
<h1>A practical guide to growing a small garden</h1>
<p>A small garden rewards attention more than it rewards scale. The soil is the first budget: compost, drainage, and patience decide what the season can support.</p>
<p>Watering deeply but less often encourages roots to travel instead of waiting at the surface. A garden is also a calendar, and the best planting windows are shorter than most beginners expect.</p>
<h2>Start with the soil</h2>
<p>Choose a few crops that suit the light and the time you actually have, rather than the ones that look best in a catalogue. The garden does not need to be optimized; it needs to be observed, season after season.</p>
<img src="/soil.svg" alt="Dark soil held in two hands" width="640" height="420" loading="lazy" />
<p>Gardeners who keep notes learn faster because the soil remembers what the notebook forgets. The economics are quiet but real: a small harvest, a shorter supply chain, and an afternoon that belongs to you.</p>
<h3>Water deeply, less often</h3>
<p>Water in the morning when you can, and let the top layer dry between deep drinks. Mulch keeps the surface from baking and gives the roots a steadier temperature.</p>
<img src="/missing.svg" width="400" height="260" />
<p>Keep a simple record of what worked: the date, the weather, the variety, and one sentence about the result. A page of notes is worth more than a shelf of theory.</p>
<aside><p>Related: <a href="https://example.org/tools" target="_blank">Garden tools</a> and <a href="/guides/soil" rel="nofollow">the soil guide</a>.</p></aside>
<form action="/subscribe" method="post">
<label for="email">Email</label><input id="email" type="email" name="email" autocomplete="email" />
<input type="search" name="q" placeholder="Search the garden notes" />
<button type="submit">Subscribe</button>
</form>
<a href="/empty"><img src="/dot.svg" alt="" width="8" height="8" /></a>
<iframe src="/frame" title="Garden tour video" loading="lazy"></iframe>
<img src="/pixel.svg" width="1" height="1" alt="" />
</article>
</main>
<footer><p>Field Notes · 2026</p></footer>
</body>
</html>`;

const FRAME = `<!doctype html><html><body><p>A small embedded video placeholder.</p></body></html>`;
const SVG = (width, height) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="#d8c8a8"/><circle cx="${width / 2}" cy="${height / 2}" r="${Math.min(width, height) / 4}" fill="#b45309"/></svg>`;

async function routePage(route) {
  const url = new URL(route.request().url());
  if (url.hostname === 'cdn.example.com') {
    return route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* noop */' });
  }
  if (url.pathname === '/article' || url.pathname === '/') {
    return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: ARTICLE });
  }
  if (url.pathname === '/frame') {
    return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: FRAME });
  }
  if (url.pathname === '/favicon.svg' || url.pathname === '/cover.svg') {
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: SVG(120, 80) });
  }
  if (url.pathname === '/soil.svg') {
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: SVG(640, 420) });
  }
  if (url.pathname === '/missing.svg') {
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: SVG(400, 260) });
  }
  if (url.pathname === '/dot.svg') {
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: SVG(8, 8) });
  }
  if (url.pathname === '/pixel.svg') {
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: SVG(1, 1) });
  }
  if (url.pathname === '/app.js') {
    return route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* app */' });
  }
  return route.fulfill({ status: 404, body: 'not found' });
}

async function waitForPage(context, part, timeout = 15000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const found = context.pages().find((page) => page.url().includes(part));
    if (found) return found;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for ${part}`);
}

function watch(page, label) {
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`${label}: ${message.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`${label}: ${error.message}`));
}

let context;
try {
  await mkdir(screenshotsDir, { recursive: true });

  const productionManifest = JSON.parse(
    await readFile(path.join(productionExtension, 'manifest.json'), 'utf8'),
  );
  console.log('production permissions:', productionManifest.permissions.join(', '));
  if (productionManifest.host_permissions?.length) {
    throw new Error('Production build has unexpected host permissions');
  }
  if (productionManifest.content_scripts?.length) {
    throw new Error('Production build has an unexpected content script');
  }

  // Playwright cannot click Chrome's toolbar or trigger a global extension
  // command. This temporary copy adds one host permission so the same built
  // code can exercise the scan -> popup -> report -> highlight flow. The
  // production manifest remains the least-privilege artifact checked above.
  await cp(productionExtension, smokeExtension, { recursive: true });
  const smokeManifest = JSON.parse(
    await readFile(path.join(smokeExtension, 'manifest.json'), 'utf8'),
  );
  smokeManifest.host_permissions = ['https://example.test/*'];
  await writeFile(
    path.join(smokeExtension, 'manifest.json'),
    JSON.stringify(smokeManifest, null, 2),
  );
  console.log('smoke-only host permission: https://example.test/*');

  context = await chromium.launchPersistentContext(userDataDir, {
    channel: 'chromium',
    headless: true,
    viewport: { width: 1440, height: 1000 },
    args: [
      `--disable-extensions-except=${smokeExtension}`,
      `--load-extension=${smokeExtension}`,
    ],
  });
  await context.route(/^https:\/\/(example\.test|cdn\.example\.com)\//, routePage);

  let [worker] = context.serviceWorkers();
  if (!worker) worker = await context.waitForEvent('serviceworker');
  const extensionId = new URL(worker.url()).host;
  console.log('extension id:', extensionId);
  console.log('commands:', await worker.evaluate(() => chrome.commands.getAll()));

  const article = await context.newPage();
  watch(article, 'article');
  await article.goto('https://example.test/article');
  await article.waitForLoadState('load');
  const welcomeTab = context.pages().find((page) => page.url().includes('welcome.html'));
  if (welcomeTab) await welcomeTab.close();
  await article.bringToFront();

  const popupUrl = `chrome-extension://${extensionId}/popup.html`;
  await worker.evaluate((url) => chrome.tabs.create({ url, active: false }), popupUrl);
  const popup = await waitForPage(context, 'popup.html');
  watch(popup, 'popup');
  try {
    await popup.waitForSelector('.popup-title', { timeout: 20000 });
  } catch (error) {
    console.log('popup body:', await popup.locator('body').innerText());
    console.log('console errors so far:', errors);
    await popup.screenshot({ path: path.join(screenshotsDir, 'debug-popup.png') });
    throw error;
  }
  const popupText = await popup.locator('body').innerText();
  if (!popupText.includes('growing a small garden')) {
    throw new Error(`Popup did not render the report: ${popupText.slice(0, 400)}`);
  }
  await popup.setViewportSize({ width: 400, height: 600 });
  await popup.bringToFront();
  await popup.waitForTimeout(800);
  await popup.screenshot({ path: path.join(screenshotsDir, 'popup.png') });
  const popupScore = await popup.locator('.score-dial-number').innerText();
  console.log('popup screenshot saved');

  const badge = await worker.evaluate(async () => {
    const tabs = await chrome.tabs.query({});
    const tab = tabs.find((item) => item.url?.startsWith('https://example.test/'));
    if (!tab?.id) return null;
    return {
      id: tab.id,
      text: await chrome.action.getBadgeText({ tabId: tab.id }),
    };
  });
  console.log('badge:', badge);
  if (!badge || badge.text !== popupScore) {
    throw new Error(`Badge mismatch: expected ${popupScore}, got ${badge?.text ?? 'none'}`);
  }

  await article.bringToFront();
  await popup.reload();
  await popup.waitForSelector('.popup-title', { timeout: 10000 });
  const cachedScore = await popup.locator('.score-dial-number').innerText();
  console.log('popup reload from session cache:', cachedScore);
  if (cachedScore !== popupScore) throw new Error('Cached popup score changed after reload');

  const reportId = await worker.evaluate(async () => {
    const all = await chrome.storage.session.get(null);
    const key = Object.keys(all).find((item) => item.startsWith('report:'));
    return key ? key.slice('report:'.length) : null;
  });
  if (!reportId) throw new Error('No report was cached in session storage');
  let activeReportId = reportId;

  const report = await context.newPage();
  watch(report, 'report');
  await report.setViewportSize({ width: 1440, height: 1000 });
  await report.goto(`chrome-extension://${extensionId}/report.html?id=${reportId}`);
  await report.waitForSelector('.overview-title', { timeout: 10000 });
  const reportText = await report.locator('body').innerText();
  for (const label of [
    'Content',
    'Search & sharing',
    'Accessibility',
    'Links',
    'Media',
    'Technical details',
    'All data',
  ]) {
    if (!reportText.includes(label)) throw new Error(`Report is missing ${label}`);
  }
  await report.waitForTimeout(800);
  await report.screenshot({ path: path.join(screenshotsDir, 'report-top.png') });
  await report.screenshot({
    path: path.join(screenshotsDir, 'report-full.png'),
    fullPage: true,
  });
  for (const section of ['content', 'seo', 'accessibility', 'links', 'media', 'technical', 'raw']) {
    await report.locator(`#${section}`).screenshot({
      path: path.join(screenshotsDir, `section-${section}.png`),
    });
  }
  console.log('report screenshots saved');

  const beforeRescanId = new URL(report.url()).searchParams.get('id');
  await report.locator('.rescan-btn').click();
  await report.waitForSelector('.toast', { timeout: 15000 });
  await report.waitForFunction(
    (previous) => new URL(location.href).searchParams.get('id') !== previous,
    beforeRescanId,
    { timeout: 10000 },
  );
  activeReportId = new URL(report.url()).searchParams.get('id') ?? reportId;
  console.log('rescan produced a new report id:', activeReportId !== beforeRescanId);

  const showButton = report.locator('.check-show').first();
  if (await showButton.count()) {
    await showButton.click();
    await report.waitForTimeout(500);
    const highlighted = await article.evaluate(() =>
      Boolean(document.querySelector('[style*="outline"]')),
    );
    console.log('highlight-on-page:', highlighted);
  } else {
    console.log('highlight-on-page: no selector check in this fixture');
  }

  const options = await context.newPage();
  watch(options, 'options');
  await options.setViewportSize({ width: 1200, height: 1000 });
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  await options.waitForSelector('.options-title');
  await options.screenshot({ path: path.join(screenshotsDir, 'options-top.png') });
  await options.screenshot({
    path: path.join(screenshotsDir, 'options-full.png'),
    fullPage: true,
  });
  console.log('options screenshots saved');

  const welcome = await context.newPage();
  watch(welcome, 'welcome');
  await welcome.setViewportSize({ width: 1440, height: 1000 });
  await welcome.goto(`chrome-extension://${extensionId}/welcome.html`);
  await welcome.waitForSelector('.welcome-title');
  await welcome.waitForTimeout(800);
  await welcome.screenshot({ path: path.join(screenshotsDir, 'welcome.png') });
  console.log('welcome screenshot saved');

  const mobile = await context.newPage();
  watch(mobile, 'report-mobile');
  await mobile.setViewportSize({ width: 390, height: 844 });
  await mobile.goto(`chrome-extension://${extensionId}/report.html?id=${activeReportId}`);
  await mobile.waitForSelector('.overview-title');
  await mobile.waitForTimeout(800);
  await mobile.screenshot({ path: path.join(screenshotsDir, 'report-mobile.png') });
  console.log('mobile screenshot saved');

  await worker.evaluate(async () => {
    const stored = await chrome.storage.sync.get('settings');
    const settings = stored.settings ?? {};
    await chrome.storage.sync.set({ settings: { ...settings, theme: 'dark' } });
  });
  const darkReport = await context.newPage();
  watch(darkReport, 'report-dark');
  await darkReport.setViewportSize({ width: 1440, height: 1000 });
  await darkReport.goto(`chrome-extension://${extensionId}/report.html?id=${activeReportId}`);
  await darkReport.waitForSelector('.overview-title');
  await darkReport.waitForTimeout(800);
  await darkReport.screenshot({ path: path.join(screenshotsDir, 'report-dark.png') });
  await popup.bringToFront();
  await popup.waitForTimeout(400);
  await popup.screenshot({ path: path.join(screenshotsDir, 'popup-dark.png') });
  console.log('dark mode screenshots saved');

  await worker.evaluate(async () => {
    await chrome.storage.session.clear();
    const stored = await chrome.storage.sync.get('settings');
    const settings = stored.settings ?? {};
    await chrome.storage.sync.set({
      settings: { ...settings, theme: 'light', autoScan: false, excludedDomains: [] },
    });
  });
  await article.bringToFront();
  await worker.evaluate(
    (url) => chrome.tabs.create({ url, active: false }),
    `chrome-extension://${extensionId}/popup.html?state=idle`,
  );
  const idlePopup = await waitForPage(context, 'popup.html?state=idle');
  watch(idlePopup, 'popup-idle');
  await idlePopup.waitForSelector('.empty-title', { timeout: 10000 });
  await idlePopup.setViewportSize({ width: 400, height: 600 });
  await idlePopup.bringToFront();
  await idlePopup.screenshot({ path: path.join(screenshotsDir, 'popup-idle.png') });

  await worker.evaluate(async () => {
    const stored = await chrome.storage.sync.get('settings');
    const settings = stored.settings ?? {};
    await chrome.storage.sync.set({
      settings: { ...settings, autoScan: true, excludedDomains: ['example.test'] },
    });
  });
  await article.bringToFront();
  await worker.evaluate(
    (url) => chrome.tabs.create({ url, active: false }),
    `chrome-extension://${extensionId}/popup.html?state=blocked`,
  );
  const blockedPopup = await waitForPage(context, 'popup.html?state=blocked');
  watch(blockedPopup, 'popup-blocked');
  await blockedPopup.waitForSelector('.empty-title', { timeout: 10000 });
  await blockedPopup.setViewportSize({ width: 400, height: 600 });
  await blockedPopup.bringToFront();
  await blockedPopup.screenshot({ path: path.join(screenshotsDir, 'popup-blocked.png') });
  console.log('empty-state screenshots saved');

  const reportTitle = await report.locator('.overview-title').innerText();
  console.log('popup score:', popupScore);
  console.log('report title:', reportTitle);
  console.log('console errors:', errors.length ? errors : 'none');
  if (errors.length) {
    throw new Error(`Console errors found:\n${errors.join('\n')}`);
  }

  console.log('SMOKE OK');
} finally {
  if (context) await context.close();
  await rm(tempRoot, { recursive: true, force: true });
}
