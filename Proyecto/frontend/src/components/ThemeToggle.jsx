import { useState } from 'react';
import { applyTheme } from '../theme';
import { IconMoon, IconSun } from './icons';

export default function ThemeToggle({ className = '' }) {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'light');
  const isDark = theme === 'dark';

  function toggle() {
    const next = isDark ? 'light' : 'dark';
    applyTheme(next, true);
    setTheme(next);
  }

  return (
    <button
      type="button"
      className={`round-btn ${className}`}
      onClick={toggle}
      aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      title={isDark ? 'Modo claro' : 'Modo oscuro'}
    >
      {isDark ? <IconSun /> : <IconMoon />}
    </button>
  );
}
