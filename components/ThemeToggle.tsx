import { MonitorIcon, MoonIcon, SunIcon } from './icons';

type Theme = 'system' | 'light' | 'dark';

const NEXT: Record<Theme, Theme> = {
  system: 'light',
  light: 'dark',
  dark: 'system',
};

const LABEL: Record<Theme, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
};

const ICON = {
  system: MonitorIcon,
  light: SunIcon,
  dark: MoonIcon,
};

export function ThemeToggle({
  theme,
  onChange,
}: {
  theme: Theme;
  onChange: (theme: Theme) => void;
}) {
  const next = NEXT[theme];
  const Icon = ICON[theme];
  return (
    <button
      type="button"
      className="icon-btn"
      onClick={() => onChange(next)}
      title={`Theme: ${LABEL[theme]} — switch to ${LABEL[next]}`}
      aria-label={`Theme: ${LABEL[theme]}. Switch to ${LABEL[next]}.`}
    >
      <Icon size={16} />
    </button>
  );
}
