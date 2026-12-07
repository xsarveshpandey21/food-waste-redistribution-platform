import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/lib/themeContext';
import { Button } from '@/components/ui';

export function ThemeToggle() {
  const { mode, toggleMode } = useTheme();
  const dark = mode === 'dark';
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggleMode}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={dark}
    >
      {dark ? <Sun aria-hidden="true" className="h-5 w-5" /> : <Moon aria-hidden="true" className="h-5 w-5" />}
    </Button>
  );
}
