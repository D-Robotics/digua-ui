import { App as AntdApp, ConfigProvider, theme as antdTheme } from 'antd';
import type { ThemeConfig } from 'antd';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { createDiguaTheme } from '../theme';
import type { DiguaResolvedMode } from '../theme';

export type DiguaThemeMode = DiguaResolvedMode | 'system';

export interface DiguaProviderProps {
  children: ReactNode;
  mode?: DiguaThemeMode;
  defaultMode?: DiguaThemeMode;
  onModeChange?: (mode: DiguaThemeMode) => void;
  compact?: boolean;
  theme?: ThemeConfig;
  syncRoot?: boolean;
}

interface DiguaThemeContextValue {
  mode: DiguaThemeMode;
  resolvedMode: DiguaResolvedMode;
  setMode: (mode: DiguaThemeMode) => void;
}

const DiguaThemeContext = createContext<DiguaThemeContextValue | null>(null);

function systemMode(): DiguaResolvedMode {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

export function DiguaProvider({
  children,
  mode,
  defaultMode = 'light',
  onModeChange,
  compact = false,
  theme,
  syncRoot = true,
}: DiguaProviderProps) {
  const [internalMode, setInternalMode] = useState<DiguaThemeMode>(defaultMode);
  const [system, setSystem] = useState<DiguaResolvedMode>(systemMode);
  const currentMode = mode ?? internalMode;
  const resolvedMode = currentMode === 'system' ? system : currentMode;

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const update = (event: MediaQueryListEvent) => setSystem(event.matches ? 'dark' : 'light');
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!syncRoot) return;
    const root = document.documentElement;
    const previousTheme = root.getAttribute('data-theme');
    const previousScheme = root.style.colorScheme;
    root.setAttribute('data-theme', resolvedMode);
    root.style.colorScheme = resolvedMode;
    return () => {
      if (previousTheme === null) root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', previousTheme);
      root.style.colorScheme = previousScheme;
    };
  }, [resolvedMode, syncRoot]);

  const value = useMemo<DiguaThemeContextValue>(() => ({
    mode: currentMode,
    resolvedMode,
    setMode(nextMode) {
      if (mode === undefined) setInternalMode(nextMode);
      onModeChange?.(nextMode);
    },
  }), [currentMode, mode, onModeChange, resolvedMode]);

  const resolvedTheme = useMemo(
    () => createDiguaTheme(resolvedMode, compact, theme),
    [compact, resolvedMode, theme],
  );

  return (
    <ConfigProvider theme={resolvedTheme}>
      <AntdApp>
        <DiguaThemeContext.Provider value={value}>{children}</DiguaThemeContext.Provider>
      </AntdApp>
    </ConfigProvider>
  );
}

export function useDiguaTheme(): DiguaThemeContextValue {
  const value = useContext(DiguaThemeContext);
  if (!value) throw new Error('useDiguaTheme 必须在 DiguaProvider 内使用');
  return value;
}

export { antdTheme };
