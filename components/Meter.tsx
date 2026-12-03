export function Meter({
  value,
  min,
  max,
  scaleMax,
  label,
}: {
  value: number;
  min: number;
  max: number;
  scaleMax: number;
  label: string;
}) {
  const safe = Math.max(0, Math.min(scaleMax, value));
  const position = (safe / scaleMax) * 100;
  const zoneLeft = (min / scaleMax) * 100;
  const zoneWidth = ((max - min) / scaleMax) * 100;
  const tone = value >= min && value <= max ? 'ok' : value === 0 ? 'bad' : 'warn';

  return (
    <div
      className={`meter meter-${tone}`}
      role="img"
      aria-label={`${label}: ${value}. Suggested range ${min} to ${max}.`}
    >
      <span className="meter-zone" style={{ left: `${zoneLeft}%`, width: `${zoneWidth}%` }} />
      <span className="meter-fill" style={{ width: `${position}%` }} />
      <span className="meter-marker" style={{ left: `${position}%` }} />
      <span className="meter-min mono-label">{min}</span>
      <span className="meter-max mono-label">{max}</span>
    </div>
  );
}
