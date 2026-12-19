/**
 * Digua UI · Ant Design 5 主题包
 * 对齐 trainer 技术栈（React 18 + antd 5.26 + pnpm monorepo）。
 *
 * 接入方式（trainer 内）：
 *   1. 将本文件放入 trainer/common/themes/（新建包 @trainer/themes 或 @digua/theme）
 *   2. 在应用入口包裹：
 *        import { ConfigProvider } from 'antd';
 *        import { diguaLightTheme, diguaDarkTheme } from '@trainer/themes';
 *        <ConfigProvider theme={diguaLightTheme}><App /></ConfigProvider>
 *   3. 暗色切换只需替换为 diguaDarkTheme，或 algorithm 组合使用。
 *
 * 三层令牌说明：
 *   token      = Seed / Alias Token（全局种子与别名，派生全量梯度）
 *   components = Component Token（组件级覆盖，互不影响）
 */

import type { ThemeConfig } from 'antd';
import { theme as antdTheme } from 'antd';

/** 品牌种子：实测自 d-robotics.cc */
export const diguaSeed = {
  orange: '#FF5125', // 主橙：导航当前项 / 链接 / 主按钮
  amber: '#FE7D03',  // 橙黄：警告 / 数据可视化次色
  deepOrange: '#F93700', // 深橙：品牌渐变起点
} as const;

/** 共享 Seed Token：明暗主题共用 */
const sharedToken: ThemeConfig['token'] = {
  colorPrimary: diguaSeed.orange,
  colorInfo: diguaSeed.orange,
  colorWarning: diguaSeed.amber,
  colorSuccess: '#16A34A',
  colorError: '#E5484D',

  borderRadius: 8,
  borderRadiusSM: 4,
  borderRadiusLG: 12,

  fontFamily:
    '"Inter Tight", "Noto Sans SC", -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif',
  fontFamilyCode: '"JetBrains Mono", "SFMono-Regular", Consolas, monospace',
  fontSize: 14,

  controlHeight: 36,
  controlHeightSM: 28,
  controlHeightLG: 44,

  // 交互反馈：悬停即上色，动效统一 160–320ms
  motionDurationFast: '0.16s',
  motionDurationMid: '0.32s',
  motionDurationSlow: '0.64s',

  // 链接与主色一致，hover/active 由算法派生（橙 5 / 橙 7）
  colorLink: diguaSeed.orange,
  colorLinkHover: '#FF7857',
  colorLinkActive: '#D93812',
};

/** 共享 Component Token：组件级品牌定制 */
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
  // 数据密集表格的等宽数字用全局 CSS 保证：
  // .ant-table, .ant-statistic-content { font-variant-numeric: tabular-nums; }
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
  Pagination: {
    itemActiveBg: '#FFF2EC',
  },
  Message: {
    contentBg: '#FFFFFF',
  },
  Modal: {
    titleFontSize: 18,
  },
  Card: {
    borderRadiusLG: 12,
  },
};

/** 浅色主题（默认） */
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

/** 暗色主题：暖黑底，主橙提亮保证对比度 */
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
    Tag: {
      defaultBg: '#3A1A10',
      defaultColor: '#FFA184',
    },
    Input: {
      ...sharedComponents.Input,
      activeShadow: '0 0 0 3px rgba(255, 107, 66, 0.18)',
    },
  },
  algorithm: antdTheme.darkAlgorithm,
};

/** 紧凑模式（数据密集的 trainer 后台可选）：与任意主题组合 */
export const diguaCompactTheme: ThemeConfig = {
  ...diguaLightTheme,
  algorithm: [antdTheme.defaultAlgorithm, antdTheme.compactAlgorithm],
};

export default diguaLightTheme;
