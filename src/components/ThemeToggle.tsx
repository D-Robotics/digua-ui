import { Button } from './Button';
import type { ButtonProps } from './Button';
import { useDiguaTheme } from './DiguaProvider';

export interface ThemeToggleProps extends Omit<ButtonProps, 'onClick' | 'children'> {
  lightText?: string;
  darkText?: string;
}

export function ThemeToggle({ lightText = '切换为暗色', darkText = '切换为浅色', ...props }: ThemeToggleProps) {
  const { resolvedMode, setMode } = useDiguaTheme();
  const dark = resolvedMode === 'dark';
  return (
    <Button
      {...props}
      aria-label={props['aria-label'] ?? (dark ? darkText : lightText)}
      aria-pressed={dark}
      onClick={() => setMode(dark ? 'light' : 'dark')}
    >
      {dark ? darkText : lightText}
    </Button>
  );
}
