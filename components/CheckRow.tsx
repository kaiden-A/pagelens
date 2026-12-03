import type { Check } from '@/lib/types';
import { severityLabel } from '@/lib/report-format';

import { CrosshairIcon } from './icons';

export function StatusPill({ status }: { status: Check['status'] }) {
  return (
    <span className={`severity severity-${status}`}>{severityLabel(status)}</span>
  );
}

type CheckRowProps = {
  check: Check;
  onHighlight?: (selector: string) => void;
  hidePassDetail?: boolean;
};

export function CheckRow({ check, onHighlight, hidePassDetail = false }: CheckRowProps) {
  const isPass = check.status === 'pass';
  return (
    <div className={`check-row${isPass ? ' check-row-pass' : ''}`}>
      <StatusPill status={check.status} />
      <div className="check-copy">
        <span className="check-label">{check.label}</span>
        {(!isPass || !hidePassDetail) && <p className="check-detail">{check.detail}</p>}
      </div>
      {check.selector && onHighlight && (
        <button
          type="button"
          className="btn btn-sm btn-ghost check-show"
          onClick={() => onHighlight(check.selector as string)}
          aria-label={`Show ${check.label} on the page`}
        >
          <CrosshairIcon size={13} />
          Show
        </button>
      )}
    </div>
  );
}
