import { Monitor, Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../../types/documind';

interface ThemeSwitcherProps {
  theme: ThemeMode;
  onChange: (mode: ThemeMode) => void;
  compact?: boolean;
}

const OPTIONS: Array<{ value: ThemeMode; label: string; icon: typeof Sun }> = [
  { value: 'light', label: 'Light theme', icon: Sun },
  { value: 'system', label: 'System theme', icon: Monitor },
  { value: 'dark', label: 'Dark theme', icon: Moon },
];

export function ThemeSwitcher({ theme, onChange, compact = false }: ThemeSwitcherProps) {
  return (
    <div
      role="group"
      aria-label="Theme preference"
      className="inline-flex items-center gap-0.5 rounded-full border border-dm-border bg-dm-surface p-0.5 transition-colors"
    >
      {OPTIONS.map(({ value, label, icon: Icon }) => {
        const active = theme === value;
        return (
          <button
            key={value}
            type="button"
            onClick={() => onChange(value)}
            aria-label={label}
            aria-pressed={active}
            title={label}
            className={`inline-flex items-center justify-center rounded-full transition-colors duration-150 ${
              compact ? 'h-6 w-6' : 'h-7 w-7'
            } ${
              active
                ? 'bg-dm-elevated text-dm-text ring-1 ring-dm-border'
                : 'text-dm-subtext hover:bg-dm-hover/60 hover:text-dm-text'
            }`}
          >
            <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        );
      })}
    </div>
  );
}
