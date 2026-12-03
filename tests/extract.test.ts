// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';

import { extractPageSnapshot } from '../lib/extract-page';

describe('extractPageSnapshot', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    document.documentElement.lang = 'en';
    document.title = 'A test article about soil';
  });

  it('reads title, metadata, canonical, icons, images, and structured data', () => {
    document.head.innerHTML = `
      <title>A test article about soil</title>
      <meta name="description" content="A short description of the test page." />
      <meta property="og:title" content="A test article about soil" />
      <meta property="og:image" content="/cover.jpg" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <link rel="canonical" href="/article" />
      <link rel="icon" href="/favicon.ico" />
      <script type="application/ld+json">
        {"@type":"Article","headline":"A test article","author":{"@type":"Person","name":"Ada"}}
      </script>
    `;
    document.body.innerHTML = `
      <main>
        <h1>A test article about soil</h1>
        <p>This is enough text to exercise the content extractor and the summary.</p>
        <img src="/images/soil.jpg" alt="Soil in a hand" />
        <img src="/images/rule.png" />
      </main>
    `;

    const snapshot = extractPageSnapshot();

    expect(snapshot.title).toBe('A test article about soil');
    expect(snapshot.description).toBe('A short description of the test page.');
    expect(snapshot.canonical).toContain('/article');
    expect(snapshot.favicon).toContain('/favicon.ico');
    expect(snapshot.social['og:title']).toBe('A test article about soil');
    expect(snapshot.images.length).toBe(2);
    expect(snapshot.counts.images).toBe(2);
    expect(snapshot.counts.imagesMissingAlt).toBe(1);
    expect(snapshot.jsonLd[0]?.types).toContain('Article');
    expect(snapshot.schema.some((block) => block.type === 'Article')).toBe(true);
    expect(snapshot.meta.some((entry) => entry.key === 'description')).toBe(true);
    expect(snapshot.performance).toHaveProperty('reported');
    expect(snapshot.htmlBytes).toBeGreaterThan(0);
    expect(snapshot.url).toContain('/');
  });

  it('survives a page with no metadata, no images, and invalid JSON-LD', () => {
    document.head.innerHTML = '<script type="application/ld+json">{</script>';
    document.body.innerHTML = '<p>Bare page.</p>';

    const snapshot = extractPageSnapshot();

    expect(snapshot.description).toBe('');
    expect(snapshot.images).toEqual([]);
    expect(snapshot.jsonLd[0]?.error).toBeTruthy();
    expect(snapshot.truncation).toEqual([]);
    expect(snapshot.counts.h1).toBe(0);
  });

  it('carries a selection through the config', () => {
    document.body.innerHTML = '<main>Some page text.</main>';
    const snapshot = extractPageSnapshot({ selection: '  selected words  ' });
    expect(snapshot.selection).toBe('selected words');
  });
});
