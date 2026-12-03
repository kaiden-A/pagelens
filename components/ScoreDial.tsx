import { useEffect, useState } from 'react';

type ScoreDialProps = {
  score: number;
  grade?: string;
  size?: number;
  showGrade?: boolean;
};

export function ScoreDial({ score, grade, size = 148, showGrade = true }: ScoreDialProps) {
  const safeScore = Math.max(0, Math.min(100, Math.round(score)));
  const [active, setActive] = useState(0);
  const ticks = 54;
  const activeTicks = Math.round((safeScore / 100) * ticks);
  const numberSize = Math.max(26, Math.round(size * 0.31));

  useEffect(() => {
    const frame = requestAnimationFrame(() => setActive(activeTicks));
    return () => cancelAnimationFrame(frame);
  }, [activeTicks]);

  return (
    <div
      className="score-dial"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Page score ${safeScore} out of 100${grade ? `, ${grade}` : ''}`}
    >
      <svg viewBox="0 0 120 120" width={size} height={size} aria-hidden="true">
        <circle
          cx="60"
          cy="60"
          r="39"
          fill="none"
          stroke="var(--instrument-line)"
          strokeWidth="0.7"
          opacity="0.65"
        />
        {Array.from({ length: ticks }, (_, index) => {
          const angle = (index / ticks) * Math.PI * 2 - Math.PI / 2;
          const inner = 44;
          const outer = index % 9 === 0 ? 51 : 49;
          return (
            <line
              key={index}
              className="score-dial-tick"
              x1={60 + Math.cos(angle) * inner}
              y1={60 + Math.sin(angle) * inner}
              x2={60 + Math.cos(angle) * outer}
              y2={60 + Math.sin(angle) * outer}
              stroke={index < active ? 'var(--instrument-accent)' : 'var(--instrument-line)'}
              strokeWidth={index % 9 === 0 ? 1.5 : 1}
              strokeLinecap="square"
              opacity={index < active ? 1 : 0.7}
            />
          );
        })}
        <circle
          cx="60"
          cy="60"
          r="55"
          fill="none"
          stroke="var(--instrument-line)"
          strokeWidth="0.6"
          opacity="0.45"
        />
      </svg>
      <div className="score-dial-center">
        <span className="score-dial-number" style={{ fontSize: numberSize }}>
          {safeScore}
        </span>
        <span className="score-dial-denom">/ 100</span>
        {showGrade && grade && <span className="score-dial-grade">{grade}</span>}
      </div>
    </div>
  );
}
