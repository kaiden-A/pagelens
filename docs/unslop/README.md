# PageLens: the unslop pass

## The insight

People who build and audit pages use PageLens while looking at the page itself. They are comparing what they see with what search engines, screen readers, and the browser report. The objects in that work are a page sheet, a loupe, a ruler, and annotation marks.

## What was borrowed

- Warm cream paper, a high-contrast serif, and a terracotta accent — the current default AI editorial look.
- Tiny all-caps mono labels on nearly every block, which made ordinary text pretend to be technical.
- Decorative section numbers `01–08` even though the report is not a sequence.
- The same soft rounded card, border, and shadow repeated for every data group.
- A round percentage ring for the score, which could belong to any dashboard.
- Empty states made of a grey sentence and a generic circle icon.
- A fake report card in the welcome hero instead of a picture from the product's world.

## The direction

**Optical bench.** A quiet inspection instrument on cool mineral paper.

- Palette: mineral paper `#E8EDEB`, ink `#0F191B`, signal orange `#C84626`, petrol for links.
- Type: Archivo for UI and headings, IBM Plex Mono for measurements and labels.
- Shape: 2–5px corners, 1px rules, 2px section rules, flat sheets. No soft card kit.
- Signature: the tick dial, the square barcode site mark, the signal-orange scan line, and the page-specimen illustration.
- Copy: shorter and plainer. “Page summary” instead of “What this page is about”; “Problems to fix” instead of “Top fixes”; “Review” instead of “Warn”.

## What replaced what

| Before | After |
| --- | --- |
| Cream + serif + terracotta | Cool mineral paper, ink, signal orange |
| Soft rounded cards everywhere | Flat ruled sheets with one dark instrument panel |
| Percentage ring | Tick dial with a single orange scale |
| Numbered section labels | Plain section titles and a quiet section rail |
| Uppercase mono labels at 8–10px | Sentence-case labels at 10.5–11px |
| Generic empty circle | Authored blank, locked, and expired specimen glyphs |
| Fake report preview | Hand-authored page-under-lens SVG with callouts |
| Poetic options/welcome copy | Plain, task-led copy |

## Images

Limora was not connected in this session, so no generated images were used and no credits were spent. The visual assets are hand-authored SVG:

- `components/SpecimenIllustration.tsx` — page sheet, lens, scan line, callouts, score plate.
- `components/SpecimenGlyph.tsx` — blank, locked, and expired states.
- `components/ScoreDial.tsx` — the tick dial.
- `components/Brand.tsx` — the mark and square barcode site tag.
- `public/icon/icon.svg` — the toolbar icon.

Before captures are in this folder. After captures are in `docs/screenshots/`.
