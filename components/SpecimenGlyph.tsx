export function SpecimenGlyph({
  variant = 'blank',
}: {
  variant?: 'blank' | 'locked' | 'expired';
}) {
  return (
    <svg
      className="specimen-glyph"
      viewBox="0 0 160 120"
      width="152"
      height="114"
      aria-hidden="true"
      focusable="false"
    >
      <g stroke="var(--ink)" strokeWidth="1.1" fill="var(--paper-raised)">
        <rect x="38" y="16" width="84" height="88" rx="2" />
        <path d="M38 32h84" fill="none" />
      </g>
      <circle cx="48" cy="24" r="2" fill="var(--accent)" />
      <circle cx="56" cy="24" r="1.6" fill="var(--line-strong)" />
      <path d="M48 46h48M48 56h34M48 66h44M48 76h26" stroke="var(--line-strong)" strokeWidth="2" />

      {variant === 'blank' && (
        <g>
          <circle cx="80" cy="68" r="29" fill="none" stroke="var(--accent)" strokeWidth="1.4" />
          <circle cx="80" cy="68" r="20" fill="none" stroke="var(--ink)" opacity="0.35" />
          <path d="M80 33v10M80 93v10M45 68h10M105 68h10" stroke="var(--ink)" opacity="0.5" />
          <circle cx="80" cy="68" r="3" fill="var(--accent)" />
        </g>
      )}

      {variant === 'locked' && (
        <g>
          <rect x="92" y="62" width="30" height="26" rx="2" fill="var(--ink)" />
          <path
            d="M100 62v-8a7 7 0 0 1 14 0v8"
            fill="none"
            stroke="var(--ink)"
            strokeWidth="2.4"
          />
          <circle cx="107" cy="75" r="2.4" fill="var(--accent)" />
          <path d="M107 77v5" stroke="var(--accent)" strokeWidth="2" />
        </g>
      )}

      {variant === 'expired' && (
        <g>
          <path
            d="M38 88 73 16h-24L38 62v26Z"
            fill="var(--paper-sunk)"
            opacity="0.7"
          />
          <path d="M90 25 116 63" stroke="var(--bad)" strokeWidth="2" />
          <path d="M112 27 94 65" stroke="var(--bad)" strokeWidth="2" />
          <path d="M44 92h30M80 92h35" stroke="var(--line-strong)" strokeDasharray="3 4" />
        </g>
      )}

      <path d="M26 106h108" stroke="var(--line-strong)" strokeWidth="0.8" />
      <path d="M26 106v5M134 106v5" stroke="var(--line-strong)" strokeWidth="0.8" />
    </svg>
  );
}
