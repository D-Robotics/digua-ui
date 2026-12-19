import type { ThemeConfig } from 'antd';
import { theme as antdTheme } from 'antd';

export const diguaSeed = {
  orange: '#FF5125',
  amber: '#FE7D03',
  deepOrange: '#F93700',
} as const;

const sharedToken: ThemeConfig['token'] = {
  colorPrimary: diguaSeed.orange,
  colorInfo: diguaSeed.orange,
  colorWarning: diguaSeed.amber,
  colorSuccess: '#16A34A',
  colorError: '#E5484D',
  borderRadius: 8,
  borderRadiusSM: 4,
  borderRadiusLG: 12,
  fontFamily: '"Inter Tight", "Noto Sans SC", -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif',
  fontFamilyCode: '"JetBrains Mono", "SFMono-Regular", Consolas, monospace',
  fontSize: 14,
  controlHeight: 36,
  controlHeightSM: 28,
  controlHeightLG: 44,
  motionDurationFast: '0.16s',
  motionDurationMid: '0.32s',
  motionDurationSlow: '0.64s',
  colorLink: diguaSeed.orange,
  colorLinkHover: '#FF7857',
  colorLinkActive: '#D93812',
};

const sharedComponents: ThemeConfig['components'] = {
  Button: {
    primaryShadow: '0 6px 16px rgba(255, 81, 37, 0.28)',
    defaultBorderColor: '#EAE3DD',
    fontWeight: 500,
  },
  Table: {
    headerBg: '#F4F0EC',
    headerColor: '#4A4039',
    rowHoverBg: '#FFF2EC',
    borderColor: '#EAE3DD',
  },
  Tabs: {
    itemSelectedColor: diguaSeed.orange,
    inkBarColor: diguaSeed.orange,
    itemHoverColor: '#FF7857',
  },
  Switch: {
    colorPrimary: diguaSeed.orange,
    colorPrimaryHover: '#FF7857',
  },
  Slider: {
    handleColor: diguaSeed.orange,
    handleActiveColor: '#FF7857',
    trackBg: diguaSeed.orange,
    trackHoverBg: '#FF7857',
    dotBorderColor: '#FFC4AD',
  },
  Progress: {
    defaultColor: diguaSeed.orange,
    remainingColor: '#F4F0EC',
  },
  Tag: {
    defaultBg: '#FFF2EC',
    defaultColor: '#D93812',
  },
  Input: {
    activeBorderColor: diguaSeed.orange,
    hoverBorderColor: '#FFA184',
    activeShadow: '0 0 0 3px rgba(255, 81, 37, 0.12)',
  },
  Select: {
    optionSelectedBg: '#FFF2EC',
    optionSelectedColor: '#D93812',
  },
  Pagination: { itemActiveBg: '#FFF2EC' },
  Message: { contentBg: '#FFFFFF' },
  Modal: { titleFontSize: 18 },
  Card: { borderRadiusLG: 12 },
};

export const diguaLightTheme: ThemeConfig = {
  token: {
    ...sharedToken,
    colorBgBase: '#FAF8F6',
    colorBgContainer: '#FFFFFF',
    colorBgElevated: '#FFFFFF',
    colorBgLayout: '#FAF8F6',
    colorTextBase: '#2C2521',
    colorText: '#2C2521',
    colorTextSecondary: '#6B5F58',
    colorTextTertiary: '#8D8078',
    colorBorder: '#EAE3DD',
    colorBorderSecondary: '#F4F0EC',
  },
  components: sharedComponents,
  algorithm: antdTheme.defaultAlgorithm,
};

export const diguaDarkTheme: ThemeConfig = {
  token: {
    ...sharedToken,
    colorPrimary: '#FF6B42',
    colorBgBase: '#141110',
    colorBgContainer: '#1E1917',
    colorBgElevated: '#28211D',
    colorBgLayout: '#141110',
    colorTextBase: '#EDE5DD',
    colorText: '#EDE5DD',
    colorTextSecondary: '#A89A8F',
    colorTextTertiary: '#8D8078',
    colorBorder: '#3A302A',
    colorBorderSecondary: '#28211D',
  },
  components: {
    ...sharedComponents,
    Table: {
      ...sharedComponents.Table,
      headerBg: '#28211D',
      headerColor: '#EDE5DD',
      rowHoverBg: '#3A1A10',
      borderColor: '#3A302A',
    },
    Tag: { defaultBg: '#3A1A10', defaultColor: '#FFA184' },
    Input: {
      ...sharedComponents.Input,
      activeShadow: '0 0 0 3px rgba(255, 107, 66, 0.18)',
    },
  },
  algorithm: antdTheme.darkAlgorithm,
};

export const diguaCompactTheme: ThemeConfig = {
  ...diguaLightTheme,
  algorithm: [antdTheme.defaultAlgorithm, antdTheme.compactAlgorithm],
};

export type DiguaResolvedMode = 'light' | 'dark';

export function createDiguaTheme(
  mode: DiguaResolvedMode = 'light',
  compact = false,
  overrides: ThemeConfig = {},
): ThemeConfig {
  const base = mode === 'dark' ? diguaDarkTheme : diguaLightTheme;
  const baseAlgorithm = mode === 'dark' ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm;
  const componentOverrides = overrides.components ?? {};
  const mergedComponents: ThemeConfig['components'] = { ...base.components };
  const baseComponents = (base.components ?? {}) as Record<string, Record<string, unknown> | undefined>;

  for (const [key, overrideValue] of Object.entries(componentOverrides)) {
    if (overrideValue && typeof overrideValue === 'object') {
      Object.assign(mergedComponents as Record<string, unknown>, {
        [key]: { ...baseComponents[key], ...overrideValue },
      });
    }
  }

  return {
    ...base,
    ...overrides,
    token: { ...base.token, ...overrides.token },
    components: mergedComponents,
    algorithm: compact ? [baseAlgorithm, antdTheme.compactAlgorithm] : baseAlgorithm,
  };
}
