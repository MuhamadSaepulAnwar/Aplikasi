import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ compact = false, className = '' }) => {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? 'Ganti ke White Mode' : 'Ganti ke Dark Mode'}
      aria-label={isDark ? 'Ganti ke White Mode' : 'Ganti ke Dark Mode'}
      className={`inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-primary)] transition-colors cursor-pointer ${
        compact ? 'min-h-[36px] min-w-[36px] px-2.5' : 'min-h-[40px] px-3 py-2 text-xs font-semibold'
      } ${className}`}
    >
      {isDark ? (
        <>
          <Sun className="w-4 h-4 text-amber-400 shrink-0" />
          {!compact && <span className="whitespace-nowrap">White Mode</span>}
        </>
      ) : (
        <>
          <Moon className="w-4 h-4 text-sky-600 shrink-0" />
          {!compact && <span className="whitespace-nowrap">Dark Mode</span>}
        </>
      )}
    </button>
  );
};
