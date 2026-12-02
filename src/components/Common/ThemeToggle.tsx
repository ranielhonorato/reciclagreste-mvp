import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../store/theme';

export const ThemeToggle: React.FC = () => {
  const { theme, toggle } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggle}
      className="inline-flex items-center gap-2 rounded-xl border border-line-2 bg-surface px-3 py-2 text-xs font-semibold text-ink transition hover:bg-surface-2"
      aria-label={isDark ? 'Mudar para o modo claro' : 'Mudar para o modo escuro'}
      title={isDark ? 'Mudar para o modo claro' : 'Mudar para o modo escuro'}
    >
      {isDark ? <Sun className="h-4 w-4 text-warn" /> : <Moon className="h-4 w-4 text-info" />}
      <span className="hidden sm:inline">{isDark ? 'Modo claro' : 'Modo escuro'}</span>
    </button>
  );
};
