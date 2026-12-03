import type { Summary } from '../types';

const STOPWORDS = new Set(
  `a about above after again against all am an and any are aren't as at be because been before being below between both but by can can't cannot could couldn't did didn't do does doesn't doing don't down during each few for from further had hadn't has hasn't have haven't having he he'd he'll he's her here here's hers herself him himself his how how's i i'd i'll i'm i've if in into is isn't it it's its itself let's me more most mustn't my myself no nor not of off on once only or other ought our ours ourselves out over own same shan't she she'd she'll she's should shouldn't so some such than that that's the their theirs them themselves then there there's these they they'd they'll they're they've this those through to too under until up very was wasn't we we'd we'll we're we've were weren't what what's when when's where where's which while who who's whom why why's with won't would wouldn't you you'd you'll you're you've your yours yourself yourselves also just now new one two get got make made use used using may might must much many will can't card page site read more less click here contact privacy policy terms copyright rights reserved cookie cookies subscribe sign search menu home next previous back skip main content learn about view all see`
    .split(/\s+/)
    .filter(Boolean),
);

const WORD_RE = /[\p{L}\p{N}][\p{L}\p{N}'’_-]*/gu;

type SegmenterLike = {
  segment: (input: string) => Iterable<{ segment: string }>;
};

function getSegmenter(granularity: 'word' | 'sentence', lang: string): SegmenterLike | null {
  try {
    const intl = Intl as unknown as {
      Segmenter?: new (
        locale: string,
        options: { granularity: 'word' | 'sentence' },
      ) => SegmenterLike;
    };
    if (!intl.Segmenter) return null;
    return new intl.Segmenter(lang || 'en', { granularity });
  } catch {
    return null;
  }
}

function englishLike(lang: string): boolean {
  return !lang || lang.toLowerCase().startsWith('en');
}

function words(text: string, lang: string, filtered: boolean): string[] {
  const segmenter = getSegmenter('word', lang);
  let parts: string[];
  if (segmenter) {
    parts = Array.from(segmenter.segment(text), (item) => item.segment);
  } else {
    parts = text.match(WORD_RE) ?? [];
  }
  return parts
    .map((part) => part.toLowerCase().replace(/^['’]|['’]$/g, ''))
    .filter((part) => {
      if (!part || !/[\p{L}\p{N}]/u.test(part)) return false;
      if (!filtered) return true;
      if (part.length < 2) return false;
      if (englishLike(lang) && STOPWORDS.has(part)) return false;
      return true;
    });
}

function sentences(text: string, lang: string): string[] {
  const segmenter = getSegmenter('sentence', lang);
  let parts: string[];
  if (segmenter) {
    parts = Array.from(segmenter.segment(text), (item) => item.segment);
  } else {
    parts = text.split(/(?<=[.!?…])\s+/);
  }
  return parts
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter((part) => part.length >= 20);
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const value of a) if (b.has(value)) intersection += 1;
  return intersection / (a.size + b.size - intersection);
}

function syllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return 0;
  const groups = clean.match(/[aeiouy]+/g)?.length ?? 0;
  const silent = clean.endsWith('e') && !clean.endsWith('le') && groups > 1 ? 1 : 0;
  return Math.max(1, groups - silent);
}

function readabilityFor(text: string, lang: string): { score: number; label: string } | null {
  if (!englishLike(lang)) return null;
  const allWords = text.match(/[A-Za-z][A-Za-z'’-]*/g) ?? [];
  if (allWords.length < 40) return null;
  const sentenceParts = sentences(text, 'en');
  const sentenceCount = Math.max(1, sentenceParts.length);
  const syllableCount = allWords.reduce((sum, word) => sum + syllables(word), 0);
  const raw =
    206.835 -
    1.015 * (allWords.length / sentenceCount) -
    84.6 * (syllableCount / allWords.length);
  const score = Math.max(0, Math.min(100, Math.round(raw)));
  const label =
    score >= 80
      ? 'Very easy'
      : score >= 60
        ? 'Easy'
        : score >= 50
          ? 'Fairly difficult'
          : score >= 30
            ? 'Difficult'
            : 'Very difficult';
  return { score, label };
}

export function summarize(
  text: string,
  options: { sentences?: number; lang?: string } = {},
): Summary {
  const lang = options.lang || 'en';
  const sentenceLimit = Math.max(1, Math.min(8, options.sentences ?? 4));
  const allSentences = sentences(text, lang);
  const allWords = words(text, lang, false);
  const contentWords = words(text, lang, true);
  const wordCount = allWords.length;
  const charCount = text.length;
  const readingTimeMin = Math.max(1, Math.ceil(wordCount / 220));

  const frequency = new Map<string, number>();
  for (const word of contentWords) {
    frequency.set(word, (frequency.get(word) ?? 0) + 1);
  }

  const keywords = Array.from(frequency.entries())
    .map(([term, count]) => ({
      term,
      count,
      density: contentWords.length ? (count / contentWords.length) * 100 : 0,
    }))
    .sort((a, b) => b.count - a.count || a.term.localeCompare(b.term))
    .slice(0, 12);

  const phraseCounts = new Map<string, number>();
  const phraseWords = contentWords;
  for (let i = 0; i < phraseWords.length - 1; i += 1) {
    const first = phraseWords[i];
    const second = phraseWords[i + 1];
    if (!first || !second) continue;
    const phrase = `${first} ${second}`;
    phraseCounts.set(phrase, (phraseCounts.get(phrase) ?? 0) + 1);
  }
  const phrases = Array.from(phraseCounts.entries())
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([term]) => term);

  const sentenceScores: Array<{ index: number; sentence: string; score: number }> = [];
  allSentences.forEach((sentence, index) => {
    const tokens = words(sentence, lang, true);
    if (tokens.length < 5 || tokens.length > 80) return;
    const tokenSet = new Set(tokens);
    let score = 0;
    for (const token of tokenSet) score += frequency.get(token) ?? 0;
    score /= Math.sqrt(tokens.length);
    if (index < 4) score *= 1.25;
    if (index >= allSentences.length - 2) score *= 1.05;
    if (/\d/.test(sentence)) score *= 1.15;
    sentenceScores.push({
      index,
      sentence: sentence.replace(/\s+/g, ' ').trim(),
      score,
    });
  });

  const selected: Array<{ index: number; sentence: string }> = [];
  for (const candidate of [...sentenceScores].sort((a, b) => b.score - a.score)) {
    if (selected.length >= sentenceLimit) break;
    const candidateWords = new Set(words(candidate.sentence, lang, true));
    const duplicate = selected.some((item) =>
      jaccard(candidateWords, new Set(words(item.sentence, lang, true))) > 0.65,
    );
    if (!duplicate) selected.push({ index: candidate.index, sentence: candidate.sentence });
  }

  selected.sort((a, b) => a.index - b.index);

  let summarySentences = selected.map((item) => item.sentence);
  let note = 'Summary uses sentences from this page. No AI, no upload.';

  if (summarySentences.length === 0) {
    summarySentences = allSentences.slice(0, sentenceLimit);
  }
  if (summarySentences.length === 0 && text.trim()) {
    summarySentences = text
      .replace(/\s+/g, ' ')
      .split(/(?<=[.!?…])\s+/)
      .filter(Boolean)
      .slice(0, sentenceLimit)
      .map((sentence) => (sentence.length > 280 ? `${sentence.slice(0, 279)}…` : sentence));
    note = 'No sentence breaks were found, so the opening text is shown.';
  }
  if (wordCount < 80) {
    summarySentences = allSentences.slice(0, Math.min(2, sentenceLimit));
    note = 'Short page: showing the opening sentences.';
  }
  if (!englishLike(lang)) {
    note = 'Word filtering is tuned for English; the summary still uses this page’s sentences.';
  }

  return {
    sentences: summarySentences,
    keywords,
    phrases,
    wordCount,
    charCount,
    sentenceCount: allSentences.length,
    readingTimeMin,
    readability: readabilityFor(text, lang),
    note,
  };
}
