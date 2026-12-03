import { describe, expect, it } from 'vitest';

import { summarize } from '../lib/analyze/summary';

const ARTICLE = [
  'A small garden rewards attention more than it rewards scale.',
  'The soil is the first budget: compost, drainage, and patience decide what the season can support.',
  'Watering deeply but less often encourages roots to travel instead of waiting at the surface.',
  'A garden is also a calendar, and the best planting windows are shorter than most beginners expect.',
  'Choose a few crops that suit the light and the time you actually have, rather than the ones that look best in a catalogue.',
  'The garden does not need to be optimized; it needs to be observed, season after season.',
  'Gardeners who keep notes learn faster because the soil remembers what the notebook forgets.',
  'The economics are quiet but real: a small harvest, a shorter supply chain, and an afternoon that belongs to you.',
].join(' ');

describe('summarize', () => {
  it('selects sentences, keywords, and a reading time', () => {
    const summary = summarize(ARTICLE, { sentences: 4, lang: 'en' });
    expect(summary.sentences.length).toBe(4);
    expect(summary.wordCount).toBeGreaterThan(80);
    expect(summary.keywords.some((keyword) => keyword.term === 'garden')).toBe(true);
    expect(summary.keywords.length).toBeLessThanOrEqual(12);
    expect(summary.readingTimeMin).toBe(1);
    expect(summary.note).toContain('Summary');
    expect(summary.readability).not.toBeNull();
  });

  it('keeps the opening sentences for a short page', () => {
    const summary = summarize('A short garden note. It has two simple sentences.', {
      sentences: 4,
      lang: 'en',
    });
    expect(summary.sentences.length).toBeLessThanOrEqual(2);
    expect(summary.note).toContain('Short page');
    expect(summary.wordCount).toBeLessThan(80);
  });

  it('falls back when the text has no sentence punctuation', () => {
    const summary = summarize('soil water light season garden soil water light', {
      sentences: 3,
      lang: 'en',
    });
    expect(summary.sentences.length).toBeGreaterThan(0);
    expect(summary.sentences[0]).toContain('soil');
  });

  it('does not invent a summary for an empty page', () => {
    const summary = summarize('', { sentences: 3, lang: 'en' });
    expect(summary.sentences).toEqual([]);
    expect(summary.wordCount).toBe(0);
    expect(summary.readingTimeMin).toBe(1);
  });

  it('labels non-English summaries honestly', () => {
    const summary = summarize(
      'Le jardin demande de l’attention. Le sol est le premier budget. La saison décide du reste.',
      { sentences: 2, lang: 'fr' },
    );
    expect(summary.note).toContain('English');
    expect(summary.readability).toBeNull();
  });
});
