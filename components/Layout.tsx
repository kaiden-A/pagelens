import type { ReactNode } from 'react';

export function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  return (
    <div className="stat">
      <span className="mono-label stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {hint && <span className="stat-hint">{hint}</span>}
    </div>
  );
}

export function SectionHeading({
  title,
  description,
  actions,
  titleId,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  titleId?: string;
}) {
  return (
    <div className="section-heading">
      <div className="section-heading-copy">
        <h2 className="section-title" id={titleId}>
          {title}
        </h2>
        {description && <p className="section-description">{description}</p>}
      </div>
      {actions && <div className="section-heading-actions">{actions}</div>}
    </div>
  );
}
