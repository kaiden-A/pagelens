import { CopyButton } from '@/components/CopyButton';
import { Stat } from '@/components/Layout';
import {
  CrosshairIcon,
  DownloadIcon,
  ExternalLinkIcon,
  InfoIcon,
} from '@/components/icons';
import { Meter } from '@/components/Meter';
import { reportToJson } from '@/lib/report-format';
import type { Report } from '@/lib/types';
import { formatBytes, formatMs, prettyUrl, safeHttpHref, truncate } from '@/lib/url';

import {
  CheckList,
  DomainTable,
  KeywordChips,
  MetaTable,
  Note,
  Section,
} from './ReportBits';

type SectionProps = {
  report: Report;
  onHighlight: (selector: string) => void;
};

function ImageSource({ src }: { src: string }) {
  return (
    <span className="mono cell-source" title={src}>
      {src ? prettyUrl(src, 58) : '—'}
    </span>
  );
}

function SourceLink({ href, children }: { href: string; children?: string }) {
  const safe = safeHttpHref(href);
  if (!safe) return <span className="mono">{children || href || '—'}</span>;
  return (
    <a
      className="mono cell-source"
      href={safe}
      target="_blank"
      rel="noopener noreferrer"
      title={safe}
    >
      {children || prettyUrl(safe, 58)}
      <ExternalLinkIcon size={10} />
    </a>
  );
}

export function ContentSection({ report, onHighlight }: SectionProps) {
  const { content } = report;
  return (
    <Section
      id="content"
      title="Content"
      description="The page’s words, reading time, and heading structure."
    >
      {report.selection && (
        <div className="selection-card">
          <div className="panel-head">
            <span className="mono-label">Selected text</span>
            <span className="mono-label">{report.selection.words} words</span>
          </div>
          <p className="selection-text">“{truncate(report.selection.text, 420)}”</p>
          <div className="selection-metrics">
            <span>{report.selection.readingTimeMin} min read</span>
            <span>{report.selection.chars.toLocaleString()} characters</span>
            <span>{report.selection.sentences.length} summary sentences</span>
          </div>
        </div>
      )}

      <div className="content-grid">
        <div className="content-left">
          <div className="panel outline-panel">
            <div className="panel-head">
              <span className="mono-label">Heading structure</span>
              <span className="mono-label">{content.headings.length} visible</span>
            </div>
            {content.headings.length > 0 ? (
              <div className="outline">
                {content.headings.map((heading, index) => (
                  <div
                    className="outline-row"
                    key={`${heading.selector}-${index}`}
                    style={{ paddingLeft: `${Math.min(5, heading.level - 1) * 13}px` }}
                  >
                    <span className={`outline-level outline-level-${heading.level}`}>
                      H{heading.level}
                    </span>
                    <span className="outline-text">{heading.text}</span>
                    {heading.selector && (
                      <button
                        type="button"
                        className="icon-btn outline-show"
                        onClick={() => onHighlight(heading.selector)}
                        title="Show this heading on the page"
                        aria-label={`Show heading ${heading.text} on the page`}
                      >
                        <CrosshairIcon size={12} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted small">No headings found.</p>
            )}
          </div>

          {content.readability && (
            <div className="panel readability-panel">
              <div className="panel-head">
                <span className="mono-label">Reading level</span>
                <span className="mono-label">English</span>
              </div>
              <div className="readability-score">
                <span className="display readability-number">{content.readability.score}</span>
                <div>
                  <span className="readability-label">{content.readability.label}</span>
                  <span className="muted small">Flesch score · rough estimate</span>
                </div>
              </div>
              <div className="readability-track" aria-hidden="true">
                <span style={{ width: `${content.readability.score}%` }} />
              </div>
            </div>
          )}
        </div>

        <div className="content-side">
          <div className="mini-stat-grid">
            <Stat label="Words" value={content.stats.words.toLocaleString()} />
            <Stat label="Read time" value={`${content.stats.readingTimeMin} min`} />
            <Stat label="Sentences" value={content.stats.sentences.toLocaleString()} />
            <Stat label="Paragraphs" value={content.stats.paragraphs.toLocaleString()} />
            <Stat label="Lists" value={content.stats.lists.toLocaleString()} />
            <Stat label="Tables" value={content.stats.tables.toLocaleString()} />
            <Stat label="Code blocks" value={content.stats.codeBlocks.toLocaleString()} />
            <Stat
              label="Characters"
              value={content.stats.chars.toLocaleString()}
            />
          </div>

          <div className="panel keywords-panel">
            <div className="panel-head">
              <span className="mono-label">Common words</span>
              <span className="mono-label">from this page</span>
            </div>
            <KeywordChips keywords={content.keywords} />
            {content.phrases.length > 0 && (
              <div className="phrase-row">
                <span className="mono-label">Phrases</span>
                <div className="phrase-chips">
                  {content.phrases.map((phrase) => (
                    <span className="tag" key={phrase}>
                      {phrase}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <Note>{content.note}</Note>
          </div>
        </div>
      </div>
    </Section>
  );
}

export function SeoSection({ report, onHighlight }: SectionProps) {
  const { seo } = report;
  const social = Object.entries(seo.social);
  return (
    <Section
      id="seo"
      title="Search & sharing"
      description="How search engines and link previews may see this page."
    >
      <div className="seo-grid">
        <div className="metric-block">
          <div className="metric-head">
            <span className="mono-label">Title</span>
            <span className="metric-count mono">{seo.titleLength} chars</span>
          </div>
          <p className={`metric-value${seo.title ? '' : ' metric-missing'}`}>
            {seo.title || 'No title found'}
          </p>
          <Meter
            value={seo.titleLength}
            min={15}
            max={60}
            scaleMax={100}
            label="Title length"
          />
          <p className="meter-caption">Suggested 15–60 characters</p>
        </div>

        <div className="metric-block">
          <div className="metric-head">
            <span className="mono-label">Description</span>
            <span className="metric-count mono">{seo.descriptionLength} chars</span>
          </div>
          <p className={`metric-value metric-description${seo.description ? '' : ' metric-missing'}`}>
            {seo.description || 'No description found'}
          </p>
          <Meter
            value={seo.descriptionLength}
            min={50}
            max={160}
            scaleMax={220}
            label="Description length"
          />
          <p className="meter-caption">Suggested 50–160 characters</p>
        </div>
      </div>

      <div className="fact-grid">
        <div className="fact">
          <span className="mono-label">Canonical link</span>
          {seo.canonical ? (
            <SourceLink href={seo.canonical} />
          ) : (
            <span className="fact-missing">Not set</span>
          )}
        </div>
        <div className="fact">
          <span className="mono-label">Search indexing</span>
          <span className="mono">{seo.robots || 'No rules set'}</span>
        </div>
        <div className="fact">
          <span className="mono-label">Mobile view</span>
          <span className="mono">{seo.viewport || 'Not set'}</span>
        </div>
        <div className="fact">
          <span className="mono-label">Language</span>
          <span className="mono">{seo.lang || 'Not declared'}</span>
        </div>
        <div className="fact">
          <span className="mono-label">Other languages</span>
          <span className="mono">
            {seo.hreflang.length > 0 ? `${seo.hreflang.length} alternate(s)` : 'None'}
          </span>
        </div>
        <div className="fact">
          <span className="mono-label">Data types</span>
          <span className="mono">{seo.schemaTypes.join(', ') || 'None'}</span>
        </div>
      </div>

      <div className="seo-lower-grid">
        <div className="panel">
          <div className="panel-head">
            <span className="mono-label">Link previews</span>
            <span className="mono-label">{social.length} found</span>
          </div>
          {social.length > 0 ? (
            <div className="social-list">
              {social.map(([key, value]) => (
                <div className="social-row" key={key}>
                  <span className="mono social-key">{key}</span>
                  <span className="social-value">{value}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted small">No Open Graph or Twitter card tags found.</p>
          )}
        </div>

        <div className="panel">
          <div className="panel-head">
            <span className="mono-label">Structured data</span>
            <span className="mono-label">{seo.schema.length} block{seo.schema.length === 1 ? '' : 's'}</span>
          </div>
          {seo.schema.length > 0 ? (
            <div className="schema-list">
              {seo.schema.map((block, index) => (
                <div className="schema-block" key={`${block.type}-${index}`}>
                  <span className="schema-type mono">{block.type}</span>
                  <dl className="schema-facts">
                    {block.facts.map((fact) => (
                      <div key={`${fact.label}-${fact.value}`}>
                        <dt className="mono-label">{fact.label}</dt>
                        <dd>{fact.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted small">No Article, Product, Organization, FAQ, or Breadcrumb facts found.</p>
          )}
          {seo.jsonLdErrors.length > 0 && (
            <p className="inline-error">
              <InfoIcon size={13} /> {seo.jsonLdErrors.length} JSON-LD block(s) failed to parse.
            </p>
          )}
        </div>
      </div>

      <div className="panel checks-panel">
        <div className="panel-head">
          <span className="mono-label">Search checks</span>
          <span className="mono-label">{seo.checks.length} rules</span>
        </div>
        <CheckList checks={seo.checks} onHighlight={onHighlight} />
      </div>
    </Section>
  );
}

export function AccessibilitySection({ report, onHighlight }: SectionProps) {
  const { accessibility } = report;
  const totalFields = accessibility.labeledFields + accessibility.unlabeledFields;
  return (
    <Section
      id="accessibility"
      title="Accessibility"
      description="Checks for image descriptions, form labels, link text, heading order, and keyboard access. Automated checks are a starting point."
    >
      <div className="a11y-grid">
        <Stat
          label="Images described"
          value={`${accessibility.altCoverage}%`}
          hint={`${report.media.images.missingAlt} missing of ${report.media.images.total} images`}
        />
        <Stat
          label="Form fields"
          value={totalFields ? `${accessibility.labeledFields}/${totalFields}` : 'N/A'}
          hint={`${accessibility.unlabeledFields} unlabeled`}
        />
        <Stat
          label="Links with text"
          value={`${accessibility.totalLinks - accessibility.emptyLinks}/${accessibility.totalLinks}`}
          hint={`${accessibility.emptyLinks} unnamed`}
        />
        <Stat
          label="Frame titles"
          value={
            accessibility.totalIframes
              ? `${accessibility.iframeTitles}/${accessibility.totalIframes}`
              : 'N/A'
          }
          hint={`${accessibility.totalIframes} frame${accessibility.totalIframes === 1 ? '' : 's'}`}
        />
        <Stat
          label="Heading gaps"
          value={accessibility.headingSkips}
          hint="Skipped levels"
        />
        <Stat
          label="Duplicate IDs"
          value={accessibility.duplicateIds}
          hint="Should be unique"
        />
        <Stat
          label="Tab order"
          value={accessibility.positiveTabindex}
          hint="Bad tabindex values"
        />
        <Stat
          label="Videos without captions"
          value={accessibility.videosWithoutCaptions}
          hint={`${report.media.videos.length} video${report.media.videos.length === 1 ? '' : 's'}`}
        />
      </div>

      <div className="panel checks-panel">
        <div className="panel-head">
          <span className="mono-label">Accessibility checks</span>
          <span className="mono-label">{accessibility.checks.length} rules</span>
        </div>
        <CheckList checks={accessibility.checks} onHighlight={onHighlight} />
      </div>

      <Note>
        Automated checks are a starting point. Test with a keyboard and a screen reader as well.
      </Note>
    </Section>
  );
}

export function LinksSection({ report, onHighlight }: SectionProps) {
  const { links } = report;
  return (
    <Section
      id="links"
      title="Links"
      description="Where the page links to, and which links have no readable text."
    >
      <div className="stat-strip">
        <Stat label="Total" value={links.total.toLocaleString()} />
        <Stat label="Internal" value={links.internal.toLocaleString()} />
        <Stat label="External" value={links.external.toLocaleString()} />
        <Stat label="No-follow" value={links.nofollow.toLocaleString()} />
        <Stat label="Unnamed" value={links.empty.toLocaleString()} />
        <Stat label="Jump / email / phone" value={`${links.hash} / ${links.mail} / ${links.tel}`} />
      </div>

      <div className="panel">
        <div className="panel-head">
          <span className="mono-label">Outside sites</span>
          <span className="mono-label">{links.uniqueDomains} site{links.uniqueDomains === 1 ? '' : 's'}</span>
        </div>
        <DomainTable domains={links.domains} />
      </div>

      <div className="panel table-panel">
        <div className="panel-head">
          <span className="mono-label">Links on the page</span>
          <span className="mono-label">
            {Math.min(links.items.length, 120)} of {links.total}
          </span>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Text</th>
                <th scope="col">Destination</th>
                <th scope="col">Link type</th>
                <th scope="col" aria-label="Action" />
              </tr>
            </thead>
            <tbody>
              {links.items.slice(0, 120).map((link, index) => (
                <tr key={`${link.href}-${index}`}>
                  <td>
                    <span className={`link-text${link.named ? '' : ' link-text-empty'}`}>
                      {link.text}
                    </span>
                    {!link.named && <span className="tag tag-fail">unnamed</span>}
                  </td>
                  <td>
                    <SourceLink href={link.href} />
                  </td>
                  <td className="mono rel-cell">{link.rel.join(' ') || '—'}</td>
                  <td className="action-cell">
                    {link.selector && (
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => onHighlight(link.selector)}
                        title="Show this link on the page"
                        aria-label={`Show link ${link.text} on the page`}
                      >
                        <CrosshairIcon size={12} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {links.total > 120 && (
          <p className="table-note">
            Showing the first 120 links. Full data is in All data.
          </p>
        )}
        {links.javascript > 0 && (
          <p className="table-note">{links.javascript} javascript: links were counted but not displayed.</p>
        )}
      </div>
    </Section>
  );
}

export function MediaSection({ report, onHighlight }: SectionProps) {
  const { media } = report;
  return (
    <Section
      id="media"
      title="Media"
      description="Images, frames, video, and fonts. Images are not loaded, so this report makes no requests."
    >
      <div className="stat-strip">
        <Stat label="Images" value={media.images.total.toLocaleString()} />
        <Stat label="No description" value={media.images.missingAlt} />
        <Stat label="Decorative" value={media.images.decorative} />
        <Stat label="Lazy" value={media.images.lazy} />
        <Stat label="Tracking pixels" value={media.images.trackingPixels} />
        <Stat label="Frames / video" value={`${media.iframes.length} / ${media.videos.length}`} />
      </div>

      <div className="panel">
        <div className="panel-head">
          <span className="mono-label">File types</span>
          <span className="mono-label">images not loaded</span>
        </div>
        <div className="phrase-chips">
          {media.images.formats.length > 0 ? (
            media.images.formats.map((format) => (
              <span className="keyword-chip" key={format.domain}>
                {format.domain}
                <b className="num">{format.count}</b>
              </span>
            ))
          ) : (
            <span className="muted small">No images found.</span>
          )}
        </div>
      </div>

      <div className="panel table-panel">
        <div className="panel-head">
          <span className="mono-label">Images on the page</span>
          <span className="mono-label">
            {Math.min(media.images.items.length, 80)} of {media.images.total}
          </span>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Description</th>
                <th scope="col">File</th>
                <th scope="col">Format</th>
                <th scope="col">Size</th>
                <th scope="col">Loading</th>
                <th scope="col" aria-label="Action" />
              </tr>
            </thead>
            <tbody>
              {media.images.items.slice(0, 80).map((image, index) => (
                <tr key={`${image.src}-${index}`}>
                  <td>
                    {image.alt === null ? (
                      <span className="tag tag-fail">missing</span>
                    ) : image.alt === '' ? (
                      <span className="tag">decorative</span>
                    ) : (
                      <span className="alt-cell" title={image.alt}>
                        {truncate(image.alt, 48)}
                      </span>
                    )}
                  </td>
                  <td>
                    <ImageSource src={image.src} />
                  </td>
                  <td className="mono">{image.format}</td>
                  <td className="mono">
                    {image.naturalWidth && image.naturalHeight
                      ? `${image.naturalWidth}×${image.naturalHeight}`
                      : '—'}
                  </td>
                  <td className="mono">{image.loading || 'eager'}</td>
                  <td className="action-cell">
                    {image.selector && (
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => onHighlight(image.selector)}
                        title="Show this image on the page"
                        aria-label="Show this image on the page"
                      >
                        <CrosshairIcon size={12} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {media.images.total > 80 && (
          <p className="table-note">Showing 80 images. Full data is in All data.</p>
        )}
      </div>

      <div className="two-panel-grid">
        <div className="panel">
          <div className="panel-head">
            <span className="mono-label">Frames</span>
            <span className="mono-label">{media.iframes.length}</span>
          </div>
          {media.iframes.length > 0 ? (
            <div className="mini-list">
              {media.iframes.map((frame, index) => (
                <div className="mini-list-row" key={`${frame.src}-${index}`}>
                  <span className="tag">{frame.host || 'inline'}</span>
                  <span className="mini-list-main">
                    {frame.title || <span className="fact-missing">No title</span>}
                  </span>
                  <SourceLink href={frame.src} />
                </div>
              ))}
            </div>
          ) : (
            <p className="muted small">No frames.</p>
          )}
        </div>

        <div className="panel">
          <div className="panel-head">
            <span className="mono-label">Video & fonts</span>
            <span className="mono-label">
              {media.videos.length} video{media.videos.length === 1 ? '' : 's'}
            </span>
          </div>
          {media.videos.map((video, index) => (
            <div className="mini-list-row" key={`${video.src}-${index}`}>
              <span className={`tag ${video.captions ? '' : 'tag-fail'}`}>
                {video.captions ? 'captions' : 'no captions'}
              </span>
              <SourceLink href={video.src} />
            </div>
          ))}
          {media.fonts.length > 0 && (
            <div className="font-list">
              {media.fonts.slice(0, 12).map((font, index) => (
                <span className="tag" key={`${font.family}-${font.weight}-${index}`}>
                  {font.family} · {font.weight}
                </span>
              ))}
            </div>
          )}
          {media.videos.length === 0 && media.fonts.length === 0 && (
            <p className="muted small">No video or fonts found.</p>
          )}
        </div>
      </div>
    </Section>
  );
}

export function TechnicalSection({ report, onHighlight }: SectionProps) {
  const { technical } = report;
  return (
    <Section
      id="technical"
      title="Technical details"
      description="Timings, file sizes, scripts, forms, and security signals from one scan."
    >
      <div className="timing-grid">
        <div className="timing">
          <span className="mono-label">Server response</span>
          <span className="display timing-value">{formatMs(technical.timings.ttfb)}</span>
        </div>
        <div className="timing">
          <span className="mono-label">First paint</span>
          <span className="display timing-value">{formatMs(technical.timings.fcp)}</span>
        </div>
        <div className="timing">
          <span className="mono-label">Page ready</span>
          <span className="display timing-value">{formatMs(technical.timings.domContentLoaded)}</span>
        </div>
        <div className="timing">
          <span className="mono-label">Fully loaded</span>
          <span className="display timing-value">{formatMs(technical.timings.load)}</span>
        </div>
      </div>
      <p className="timing-note">
        <InfoIcon size={12} /> Measured once in this browser. Not a speed test; some file sizes may be
        hidden.
      </p>

      <div className="panel document-panel">
        <div className="panel-head">
          <span className="mono-label">Page details</span>
          <span className="mono-label">{technical.contentType || 'unknown type'}</span>
        </div>
        <div className="doc-grid">
          <div>
            <span className="mono-label">Text encoding</span>
            <span className="mono">{technical.charset || 'not declared'}</span>
          </div>
          <div>
            <span className="mono-label">Browser mode</span>
            <span className="mono">{technical.compatMode || '—'}</span>
          </div>
          <div>
            <span className="mono-label">Text direction</span>
            <span className="mono">{technical.dir || 'not declared'}</span>
          </div>
          <div>
            <span className="mono-label">URL values</span>
            <span className="mono">{technical.queryParamCount}</span>
          </div>
          <div>
            <span className="mono-label">Theme color</span>
            <span className="mono">{technical.themeColor || '—'}</span>
          </div>
          <div>
            <span className="mono-label">Protocol</span>
            <span className="mono">{technical.https ? 'HTTPS' : 'HTTP'}</span>
          </div>
        </div>
      </div>

      <div className="stat-strip stat-strip-four">
        <Stat label="Page elements" value={technical.domNodes.toLocaleString()} />
        <Stat label="HTML file" value={formatBytes(technical.htmlBytes)} />
        <Stat label="Page size" value={formatBytes(technical.pageWeightBytes)} />
        <Stat label="Files" value={technical.timings.resourceCount.toLocaleString()} />
        <Stat label="Scripts" value={technical.scripts.length.toLocaleString()} />
        <Stat label="Blocking" value={technical.blockingScripts} />
        <Stat label="Style files" value={technical.stylesheets.length.toLocaleString()} />
        <Stat label="Inline code" value={technical.inlineScripts} />
      </div>

      <div className="two-panel-grid">
        <div className="panel">
          <div className="panel-head">
            <span className="mono-label">File sizes</span>
            <span className="mono-label">by type</span>
          </div>
          {technical.resources.length > 0 ? (
            <div className="resource-list">
              {technical.resources.map((resource) => {
                const max = Math.max(...technical.resources.map((item) => item.bytes), 1);
                return (
                  <div className="resource-row" key={resource.type}>
                    <span className="mono resource-type">{resource.type}</span>
                    <span className="domain-bar" aria-hidden="true">
                      <span style={{ width: `${(resource.bytes / max) * 100}%` }} />
                    </span>
                    <span className="mono resource-count">
                      {resource.count} · {formatBytes(resource.bytes)}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="muted small">No file timings available.</p>
          )}
        </div>

        <div className="panel">
          <div className="panel-head">
            <span className="mono-label">Scripts from other sites</span>
            <span className="mono-label">{technical.thirdPartyScriptHosts.length}</span>
          </div>
          <DomainTable domains={technical.thirdPartyScriptHosts} />
        </div>
      </div>

      <div className="two-panel-grid">
        <div className="panel">
          <div className="panel-head">
            <span className="mono-label">Built with</span>
            <span className="mono-label">{technical.technologies.length}</span>
          </div>
          {technical.technologies.length > 0 ? (
            <div className="phrase-chips">
              {technical.technologies.map((tech) => (
                <span className="tag" key={tech.name} title={tech.evidence}>
                  {tech.name}
                  <span className="tag-conf">{tech.confidence}</span>
                </span>
              ))}
            </div>
          ) : (
            <p className="muted small">No framework or CMS found.</p>
          )}
        </div>

        <div className="panel">
          <div className="panel-head">
            <span className="mono-label">Possible trackers</span>
            <span className="mono-label">by script site</span>
          </div>
          {technical.trackers.length > 0 ? (
            <div className="phrase-chips">
              {technical.trackers.map((tracker) => (
                <span className="tag tag-accent" key={tracker.name} title={tracker.host}>
                  {tracker.name}
                </span>
              ))}
            </div>
          ) : (
            <p className="muted small">No known trackers found.</p>
          )}
          <p className="table-note">
            A guess from script sites, not proof.
          </p>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <span className="mono-label">Security</span>
          <span className="mono-label">{technical.https ? 'HTTPS' : 'Not secure'}</span>
        </div>
        <div className="security-grid">
          <div className="security-item">
            <span className="mono-label">HTTPS</span>
            <span className={technical.https ? 'fact-ok' : 'fact-bad'}>
              {technical.https ? 'Yes' : 'No'}
            </span>
          </div>
          <div className="security-item">
            <span className="mono-label">Mixed content</span>
            <span className={technical.mixedContent.length ? 'fact-bad' : 'fact-ok'}>
              {technical.mixedContent.length}
            </span>
          </div>
          <div className="security-item">
            <span className="mono-label">Unsafe forms</span>
            <span className={technical.insecureForms ? 'fact-bad' : 'fact-ok'}>
              {technical.insecureForms}
            </span>
          </div>
          <div className="security-item">
            <span className="mono-label">Cookies</span>
            <span className="mono">{technical.cookies}</span>
          </div>
          <div className="security-item">
            <span className="mono-label">Saved items</span>
            <span className="mono">{technical.localStorageKeys}</span>
          </div>
          <div className="security-item">
            <span className="mono-label">Tab items</span>
            <span className="mono">{technical.sessionStorageKeys}</span>
          </div>
        </div>
        {technical.mixedContent.length > 0 && (
          <div className="mixed-list">
            {technical.mixedContent.slice(0, 8).map((item, index) => (
              <div className="mixed-row" key={`${item.url}-${index}`}>
                <span className="tag tag-fail">{item.kind}</span>
                <span className="mono cell-source">{item.url}</span>
              </div>
            ))}
          </div>
        )}
        <p className="table-note">
          Only counts are kept, never values. HttpOnly cookies can’t be seen by page scripts.
        </p>
      </div>

      <div className="panel">
        <div className="panel-head">
          <span className="mono-label">Forms</span>
          <span className="mono-label">{technical.forms.length}</span>
        </div>
        {technical.forms.length > 0 ? (
          <div className="mini-list">
            {technical.forms.slice(0, 10).map((form, index) => (
              <div className="form-row" key={`${form.action}-${index}`}>
                <span className="tag">{form.method.toUpperCase()}</span>
                <SourceLink href={form.action} />
                <span className="mono form-fields">
                  {form.fields.length} field{form.fields.length === 1 ? '' : 's'}
                </span>
                {form.insecure && <span className="tag tag-fail">HTTP</span>}
              </div>
            ))}
          </div>
        ) : (
          <p className="muted small">No forms on this page.</p>
        )}
      </div>

      <div className="panel checks-panel">
        <div className="panel-head">
          <span className="mono-label">Checks</span>
          <span className="mono-label">{technical.checks.length} rules</span>
        </div>
        <CheckList checks={technical.checks} onHighlight={onHighlight} />
      </div>

      <div className="panel">
        <div className="panel-head">
          <span className="mono-label">Scripts</span>
          <span className="mono-label">{technical.scripts.length}</span>
        </div>
        <div className="mini-list script-list">
          {technical.scripts.slice(0, 16).map((script, index) => (
            <div className="mini-list-row" key={`${script.src}-${index}`}>
              <span className="tag">
                {script.inline ? 'inline' : script.module ? 'module' : 'script'}
              </span>
              {script.src ? <SourceLink href={script.src} /> : <span className="muted small">inline code</span>}
              {script.inHead && <span className="mono tag">head</span>}
              {script.async && <span className="tag">async</span>}
              {script.defer && <span className="tag">defer</span>}
              {!script.async && !script.defer && !script.module && script.inHead && (
                <span className="tag tag-fail">blocking</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}

export function RawSection({ report }: { report: Report }) {
  const json = reportToJson(report);
  const download = () => {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `pagelens-${report.host.replace(/[^a-z0-9.-]/gi, '-')}.json`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <Section
      id="raw"
      title="All data"
      description="The complete report, meta tags, and structured data. Useful for debugging or export."
    >
      <div className="raw-actions">
        <CopyButton text={json} label="Copy data" />
        <button type="button" className="btn" onClick={download}>
          <DownloadIcon size={14} /> Download data
        </button>
      </div>

      {report.truncation.length > 0 && (
        <div className="panel truncation-panel">
          <div className="panel-head">
            <span className="mono-label">Scan limits</span>
          </div>
          <ul className="plain-list">
            {report.truncation.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="panel">
        <div className="panel-head">
          <span className="mono-label">Meta tags</span>
          <span className="mono-label">{report.technical.metaTable.length}</span>
        </div>
        <MetaTable entries={report.technical.metaTable} />
      </div>

      <div className="panel">
        <div className="panel-head">
          <span className="mono-label">Structured data</span>
          <span className="mono-label">{report.technical.schemaRaw.length}</span>
        </div>
        {report.technical.schemaRaw.length > 0 ? (
          <div className="jsonld-list">
            {report.technical.schemaRaw.map((block, index) => (
              <details className="jsonld-block" key={index}>
                <summary>
                  <span className="mono">
                    {block.types.join(', ') || (block.error ? 'invalid' : 'no @type')}
                  </span>
                  <span className="mono-label">{block.raw.length} chars</span>
                </summary>
                {block.error && <p className="inline-error">{block.error}</p>}
                <pre className="code-block">{block.raw || '(empty)'}</pre>
              </details>
            ))}
          </div>
        ) : (
          <p className="muted small">No Structured data.</p>
        )}
      </div>

      <details className="raw-json">
        <summary>
          <span className="mono-label">Full report data</span>
          <span className="mono-label">{formatBytes(new Blob([json]).size)}</span>
        </summary>
        <pre className="code-block raw-code">{json}</pre>
      </details>

      <p className="report-note">
        Only a summary and counts are kept. Reports clear after 30 minutes.
      </p>
    </Section>
  );
}
