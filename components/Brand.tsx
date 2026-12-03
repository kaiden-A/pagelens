import { initials } from '@/lib/report-format';

export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      className="brand-mark"
    >
      <rect width="32" height="32" rx="4" fill="var(--ink)" />
      <circle cx="14.5" cy="14.5" r="6.4" fill="none" stroke="var(--accent)" strokeWidth="2" />
      <circle cx="14.5" cy="14.5" r="1.7" fill="var(--paper-raised)" />
      <path
        d="m19.4 19.4 6 6"
        stroke="var(--paper-raised)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M3.5 8V3.5H8M24 3.5h4.5V8M28.5 24v4.5H24M8 28.5H3.5V24"
        stroke="var(--paper-raised)"
        strokeWidth="0.9"
        opacity="0.5"
      />
    </svg>
  );
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="brand">
      <BrandMark size={compact ? 24 : 28} />
      <span className="brand-word">PageLens</span>
      {!compact && <span className="brand-sub">page inspector</span>}
    </span>
  );
}

export function SiteMark({ host, size = 'md' }: { host: string; size?: 'sm' | 'md' | 'lg' }) {
  const count = size === 'sm' ? 5 : size === 'md' ? 6 : 7;
  const bars = Array.from({ length: count }, (_, index) => {
    const code = host.charCodeAt(index % Math.max(1, host.length)) || 2;
    return 1.5 + (code % (size === 'sm' ? 2 : 3));
  });

  return (
    <span className={`site-mark site-mark-${size}`} aria-hidden="true">
      <span className="site-mark-bars">
        {bars.map((width, index) => (
          <i key={index} style={{ width }} />
        ))}
      </span>
      <span className="site-mark-code">{initials(host)}</span>
    </span>
  );
}
