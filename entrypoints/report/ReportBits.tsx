import type { ReactNode } from 'react';

import { CheckRow } from '@/components/CheckRow';
import { SectionHeading } from '@/components/Layout';
import type { Check, DomainCount, Keyword, MetaEntry } from '@/lib/types';

export function Section({
  id,
  title,
  description,
  actions,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      data-section={id}
      className="report-section"
      aria-labelledby={`${id}-title`}
    >
      <SectionHeading
        title={title}
        description={description}
        actions={actions}
        titleId={`${id}-title`}
      />
      {children}
    </section>
  );
}

export function CheckList({
  checks,
  onHighlight,
}: {
  checks: Check[];
  onHighlight: (selector: string) => void;
}) {
  const issues = checks.filter(
    (check) => check.status === 'fail' || check.status === 'warn',
  );
  const passing = checks.filter((check) => check.status === 'pass');
  const notChecked = checks.filter((check) => check.status === 'na');
  const otherChecks = [...passing, ...notChecked];

  return (
    <div className="check-list">
      {issues.length > 0 ? (
        issues.map((check) => (
          <CheckRow key={check.id} check={check} onHighlight={onHighlight} />
        ))
      ) : (
        <p className="all-pass-note">No problems found in this group.</p>
      )}
      {otherChecks.length > 0 && (
        <details className="pass-details">
          <summary>
            <span className="mono-label">
              {passing.length} OK
              {notChecked.length > 0 ? ` · ${notChecked.length} not checked` : ''}
            </span>
          </summary>
          <div className="pass-list">
            {otherChecks.map((check) => (
              <CheckRow
                key={check.id}
                check={check}
                onHighlight={onHighlight}
                hidePassDetail={check.status === 'pass'}
              />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

export function KeywordChips({
  keywords,
  limit = 12,
}: {
  keywords: Keyword[];
  limit?: number;
}) {
  if (keywords.length === 0) return <p className="muted small">No repeated words found.</p>;
  return (
    <div className="keyword-chips">
      {keywords.slice(0, limit).map((keyword) => (
        <span
          className="keyword-chip"
          key={keyword.term}
          title={`${keyword.count}× · ${keyword.density.toFixed(1)}% of text`}
        >
          {keyword.term}
          <b className="num">{keyword.count}</b>
        </span>
      ))}
    </div>
  );
}

export function DomainTable({ domains }: { domains: DomainCount[] }) {
  if (domains.length === 0) {
    return <p className="muted small">No outside sites found.</p>;
  }
  const max = Math.max(...domains.map((domain) => domain.count), 1);
  return (
    <div className="domain-table">
      {domains.slice(0, 14).map((domain) => (
        <div className="domain-row" key={domain.domain}>
          <span className="domain-name mono">{domain.domain || '(unknown)'}</span>
          <span className="domain-bar" aria-hidden="true">
            <span style={{ width: `${(domain.count / max) * 100}%` }} />
          </span>
          <span className="domain-count num">{domain.count}</span>
        </div>
      ))}
      {domains.length > 14 && (
        <p className="table-note">And {domains.length - 14} more in the full data.</p>
      )}
    </div>
  );
}

export function MetaTable({ entries }: { entries: MetaEntry[] }) {
  if (entries.length === 0) return <p className="muted small">No meta tags found.</p>;
  return (
    <div className="meta-table-wrap">
      <table className="meta-table">
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Value</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry, index) => (
            <tr key={`${entry.key}-${index}`}>
              <td className="mono meta-key">{entry.key}</td>
              <td className="meta-value">{entry.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CategoryBar({ label, score }: { label: string; score: number }) {
  return (
    <div className="category-bar">
      <div className="category-bar-head">
        <span className="mono-label">{label}</span>
        <span className="num category-score">{score}</span>
      </div>
      <div className="category-track">
        <span
          className={`category-fill${score < 60 ? ' category-fill-bad' : score < 75 ? ' category-fill-warn' : ''}`}
          style={{ width: `${score}%` }}
        />
      </div>
    </div>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="report-note">{children}</p>;
}
