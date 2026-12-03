export function SpecimenIllustration() {
  const mono = {
    fontFamily: 'var(--font-mono)',
    fontSize: 10,
    fill: 'var(--muted)',
    letterSpacing: '0.02em',
  } as const;

  return (
    <svg
      className="specimen-illustration"
      viewBox="0 0 580 470"
      role="img"
      aria-label="A page sheet under an inspection lens with title, headings, links, and image alt callouts"
    >
      <defs>
        <pattern id="specimen-grid" width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M12 0H0V12" fill="none" stroke="var(--line)" strokeWidth="0.35" opacity="0.45" />
        </pattern>
        <clipPath id="specimen-page-clip">
          <rect x="150" y="34" width="300" height="396" rx="2" />
        </clipPath>
      </defs>

      <rect x="0" y="0" width="580" height="470" fill="transparent" />
      <rect x="26" y="26" width="528" height="418" fill="url(#specimen-grid)" opacity="0.5" />

      <g stroke="var(--ink)" strokeWidth="0.9" opacity="0.45">
        <path d="M14 34V14h20M566 14h-20v20M14 436v20h20M566 456h-20v-20" fill="none" />
      </g>

      <rect
        x="150"
        y="34"
        width="300"
        height="396"
        rx="2"
        fill="var(--paper-raised)"
        stroke="var(--ink)"
        strokeWidth="1.1"
      />
      <path d="M150 60h300" stroke="var(--line-strong)" strokeWidth="0.8" />
      <circle cx="163" cy="47" r="2" fill="var(--accent)" />
      <circle cx="171" cy="47" r="2" fill="var(--line-strong)" />
      <circle cx="179" cy="47" r="2" fill="var(--line-strong)" />

      <g clipPath="url(#specimen-page-clip)">
        <rect x="176" y="82" width="192" height="10" fill="var(--ink)" opacity="0.88" />
        <rect x="176" y="102" width="142" height="4" fill="var(--line-strong)" />
        <rect x="176" y="121" width="248" height="4" fill="var(--line)" />
        <rect x="176" y="132" width="232" height="4" fill="var(--line)" />
        <rect x="176" y="143" width="244" height="4" fill="var(--line)" />
        <rect x="176" y="180" width="112" height="7" fill="var(--ink)" opacity="0.65" />
        <rect x="176" y="197" width="196" height="4" fill="var(--line)" />
        <rect x="176" y="208" width="220" height="4" fill="var(--line)" />
        <rect x="176" y="219" width="184" height="4" fill="var(--line)" />
        <rect x="176" y="270" width="96" height="7" fill="var(--ink)" opacity="0.65" />
        <rect x="176" y="287" width="218" height="4" fill="var(--line)" />
        <rect x="176" y="298" width="200" height="4" fill="var(--line)" />
        <rect x="176" y="309" width="228" height="4" fill="var(--line)" />
        <rect x="176" y="349" width="120" height="7" fill="var(--ink)" opacity="0.65" />
        <rect x="176" y="366" width="192" height="4" fill="var(--line)" />
        <rect x="176" y="377" width="210" height="4" fill="var(--line)" />
      </g>

      <g className="specimen-scan" clipPath="url(#specimen-page-clip)">
        <rect x="150" y="233" width="300" height="1.6" fill="var(--accent)" />
        <rect x="150" y="226" width="300" height="16" fill="var(--accent)" opacity="0.05" />
      </g>

      <g fill="none" strokeWidth="1.2">
        <circle cx="300" cy="238" r="96" stroke="var(--accent)" opacity="0.9" />
        <circle cx="300" cy="238" r="74" stroke="var(--ink)" opacity="0.38" />
        <circle cx="300" cy="238" r="4" fill="var(--accent)" stroke="none" />
        <path d="M300 128v28M300 320v28M190 238h28M382 238h28" stroke="var(--ink)" opacity="0.6" />
        {Array.from({ length: 24 }, (_, index) => {
          const angle = (index / 24) * Math.PI * 2;
          const inner = 100;
          const outer = index % 6 === 0 ? 108 : 105;
          return (
            <line
              key={index}
              x1={300 + Math.cos(angle) * inner}
              y1={238 + Math.sin(angle) * inner}
              x2={300 + Math.cos(angle) * outer}
              y2={238 + Math.sin(angle) * outer}
              stroke="var(--ink)"
              opacity={index % 6 === 0 ? 0.55 : 0.3}
              strokeWidth="0.8"
            />
          );
        })}
      </g>

      <g stroke="var(--line-strong)" strokeWidth="0.9">
        <path d="M60 70h58l50 22" fill="none" />
        <path d="M518 126h-44l-72 28" fill="none" />
        <path d="M62 338h55l48-22" fill="none" />
        <path d="M518 366h-48l-70-32" fill="none" />
      </g>
      <g fill="var(--accent)">
        <circle cx="168" cy="92" r="2.5" />
        <circle cx="402" cy="154" r="2.5" />
        <circle cx="165" cy="316" r="2.5" />
        <circle cx="400" cy="334" r="2.5" />
      </g>

      <text x="26" y="62" style={mono}>title</text>
      <text x="522" y="126" textAnchor="end" style={mono}>headings</text>
      <text x="26" y="358" style={mono}>links</text>
      <text x="522" y="384" textAnchor="end" style={mono}>image alt</text>

      <g transform="translate(444 208)">
        <rect width="92" height="58" fill="var(--instrument)" />
        <path d="M0 0h92" stroke="var(--instrument-accent)" strokeWidth="2" />
        <text
          x="10"
          y="22"
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 8,
            fill: 'var(--instrument-muted)',
            letterSpacing: '0.02em',
          }}
        >
          page score
        </text>
        <text
          x="10"
          y="47"
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 22,
            fill: 'var(--instrument-ink)',
            fontWeight: 600,
            letterSpacing: '-0.06em',
          }}
        >
          90
        </text>
        <text
          x="48"
          y="47"
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 9,
            fill: 'var(--instrument-accent)',
          }}
        >
          / 100
        </text>
      </g>

      <g transform="translate(150 448)">
        <text
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 9,
            fill: 'var(--faint)',
            letterSpacing: '0.02em',
          }}
        >
          example page · local scan
        </text>
      </g>
    </svg>
  );
}
