<div align="center">
  <a href="https://digua-ai.d-robotics.cc/p/6prg4uhznd">
    <img src="https://raw.githubusercontent.com/D-Robotics/digua-ui/main/assets/readme/hero.png" alt="Digua UI 全宽单行动态文字品牌首屏" width="100%">
  </a>

  <h1>Digua UI</h1>

  <p><strong>一套组件，从安装到完整作品。</strong></p>
  <p>复制一条命令开始使用。<br>面向机器智能门户、RDK 开发者工具、算力控制台与模型产品平台的企业级 React 组件库。</p>

  <p>
    <a href="https://www.npmjs.com/package/digua-ui"><img src="https://img.shields.io/npm/v/digua-ui?color=FF5125&label=npm&logo=npm" alt="npm version"></a>
    <a href="https://github.com/D-Robotics/digua-ui/actions/workflows/ci.yml"><img src="https://github.com/D-Robotics/digua-ui/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
    <img src="https://img.shields.io/badge/React-18%20%2F%2019-252525" alt="React 18 and 19">
    <img src="https://img.shields.io/badge/antd-5.10%2B%20%2F%206-252525" alt="antd 5.10+ and 6">
    <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-FF5125" alt="MIT license"></a>
  </p>

  <p>
    <a href="https://digua-ai.d-robotics.cc/p/6prg4uhznd"><strong>在线体验作品</strong></a> ·
    <a href="#快速开始">快速开始</a> ·
    <a href="docs/components.md">组件 API</a> ·
    <a href="CHANGELOG.md">更新日志</a>
  </p>
</div>

> 苹果风精致极简、通透毛玻璃、连续可降级的交互，以及严格的 TypeScript、ESM/CJS、设计令牌与 antd 主题。首屏只保留全宽单行品牌主张，13 个字符错峰跳入并轻微回弹；暖黑文字与单一地瓜橙强调色构成视觉，减少动态偏好下直接呈现静态文字。展示门户按“快速开始 → 完整作品 → 组件目录”组织，包含 115 个目录条目、30 个原创微交互、6 套完整作品、4 组玻璃组件和 4 个浮光组件；正式 npm API 以 `src/index.ts` 为准。

## 看见交互，而不是阅读组件清单

<a href="https://digua-ai.d-robotics.cc/p/6prg4uhznd">
  <img src="https://raw.githubusercontent.com/D-Robotics/digua-ui/main/assets/readme/interaction-tour.gif" alt="Digua UI 快速开始、明暗主题、完整作品、目录代码与部署反馈的十秒真实交互录屏" width="100%">
</a>

<div align="center"><sub>10 秒真实产品录屏：明暗切换、AI 接入、完整作品、目录代码与部署反馈。点击图片进入可交互版本。</sub></div>

## 安装

```bash
npm install digua-ui antd react react-dom
# 或：pnpm add digua-ui antd react react-dom
```

无法访问 npm registry 时，完整工程 ZIP 也内置了可安装的 tarball。解压后在业务项目执行：

```bash
npm install ./digua-ui/release/digua-ui-1.9.0.tgz antd react react-dom
```

源码与问题反馈：https://github.com/D-Robotics/digua-ui

运行要求：Node.js 18+、React 18/19、antd 5.10+ / 6.x。React 与 antd 是 peer dependencies，不会被打入组件包。完整源码开发工具链使用 Node.js 20+；Node.js 18 已纳入正式消费项目的安装、导入、类型、构建与服务端渲染验证。

### 真实兼容矩阵

| 消费组合 | React | antd | 验证内容 |
|---|---:|---:|---|
| 最低版本 | 18.0.0 | 5.10.0 | 正常 peer 解析、ESM/CJS、类型、浏览器构建、SSR、零控制台警告 |
| React 18 + antd 5 最新版 | 18.x | 5.x | 同上 |
| React 19 + antd 5 最新版 | 19.x | 5.x | 同上 |
| React 19 + antd 6 最新版 | 19.x | 6.x | 同上 |

`npm run test:compatibility` 会重新打包并创建四套全新消费项目，实际渲染 `DiguaProvider`、`Button`、`DataGrid`，检查 `Flex`、DataGrid 泛型、Slider 联合类型、CSS 和令牌入口；不使用 `--force` 或 `--legacy-peer-deps`。报告写入 `dist/compatibility-report.json`，并按 Node.js 主版本另存。TypeScript 消费测试采用严格模式和项目一致的 `skipLibCheck`，显式检查 Digua UI API，同时跳过 antd/rc 依赖自身的声明检查。

## 快速开始

```tsx
import { DiguaProvider, Button, Input, DataGrid } from 'digua-ui';
import 'digua-ui/styles.css';

const columns = [
  { title: '集群', dataIndex: 'name', key: 'name' },
  { title: '利用率', dataIndex: 'usage', key: 'usage', render: (value: number) => `${value}%` },
];

export default function App() {
  return (
    <DiguaProvider defaultMode="system">
      <main style={{ padding: 24 }}>
        <Input label="集群名称" description="用于控制台展示" />
        <Button variant="solid">创建集群</Button>
        <DataGrid
          rowKey="id"
          ariaLabel="集群列表"
          columns={columns}
          dataSource={[{ id: '1', name: 'RDK-S100', usage: 82 }]}
        />
      </main>
    </DiguaProvider>
  );
}
```

只需要 antd 主题时：

```tsx
import { ConfigProvider } from 'antd';
import { diguaLightTheme, diguaDarkTheme, diguaCompactTheme } from 'digua-ui/theme';

<ConfigProvider theme={diguaLightTheme}><App /></ConfigProvider>
```

## 从状态反馈到完整业务界面

### 轻量动态，不牺牲可读性

节点脉冲、训练声波、数字 Ticker、Epoch 进度、弹性算力开关与部署反馈，全部支持键盘语义和 `prefers-reduced-motion` 降级。

<img src="https://raw.githubusercontent.com/D-Robotics/digua-ui/main/assets/readme/motion-prelude.png" alt="Digua UI 六组轻量动态状态组件" width="100%">

### 十二组可操作界面元素

按钮体系、精确滑块、分段选择、节点步进器、能力多选、骨架屏、轻量通知、分页、状态徽章、毛玻璃播放器、工具提示与动效重播。每组都能实际操作，并支持键盘、暗色主题和减少动态偏好。

<img src="https://raw.githubusercontent.com/D-Robotics/digua-ui/main/assets/readme/elements.png" alt="Digua UI 八组组件目录与单组件交互工作台" width="100%">

### 三十个原创微交互

融合水滴、潮汐进度、下载进度环、滑动确认、弹性琴弦、粘滞标签、径向菜单、磁力点阵、排名变动、环图下钻、贡献热力、逐字歌词与字幕同步等 30 个组件，全部使用真实 DOM、事件与本地状态。它们复用目录搜索、URL 分享、代码复制和说明面板，不依赖第三方动画库，并支持键盘、移动触控和减少动态偏好。

<img src="https://raw.githubusercontent.com/D-Robotics/digua-ui/main/assets/readme/kinetic.png" alt="Digua UI 原创磁力点阵与微交互组件目录" width="100%">

### 液态玻璃选中

目录当前项与作品模板选项卡各自共享一枚液态玻璃透镜。选中变化时，同一枚透镜连续移动并短暂产生方向性形变；SVG 折射、背景模糊、边缘高光和低透明地瓜橙反射共同构成材质，不为每个按钮复制静态背景。透镜不参与读屏、焦点顺序或点击，保留原有键盘与 ARIA 语义，并支持减少动态、减少透明度和强制颜色模式降级。

<img src="https://raw.githubusercontent.com/D-Robotics/digua-ui/main/assets/readme/liquid-selection.png" alt="Digua UI 组件目录的液态玻璃选中透镜" width="100%">

### 六套完整作品、四组玻璃组件与四个浮光组件

机器智能门户、算力控制台、开发者个人中心、模型产品平台、玻璃资产平台和浮光联动展台，通过同一组模板选项卡手动切换，支持方向键、Home、End、桌面或移动视口和全屏。控制台导航、个人偏好、算法筛选、玻璃平台和浮光联动均可直接操作；自动巡览、前后按钮、组件回链与次要入口已移除。玻璃平台包含 11 个资产与支付管理模块，支持当前模块搜索、金额隐私和趋势切换；所有账户、金额和交易均为虚构数据，不连接任何金融服务。

<img src="https://raw.githubusercontent.com/D-Robotics/digua-ui/main/assets/readme/templates.png" alt="Digua UI 真实业务模板与玻璃资产平台" width="100%">

组件目录的“空间与玻璃”分类提供玻璃材质实验台、专注计时、折光卡片和通知堆栈。滑块直接改变渲染参数，计时器可开始、暂停、继续与重置，卡片支持指针和键盘翻面，通知最多保留三条并可逐条关闭。四组组件不再依附玻璃资产作品展示。

浮光联动展台将光丝播放器、图案、世界时钟与 PNG 壁纸导出连接起来；四个特色组件也可从目录独立打开。浮光、进度和导出壁纸统一采用地瓜橙与辅助橙黄。播放器仅由用户主动启动，音频在浏览器本地合成，不请求外部音频文件。运行时支持键盘、离屏与后台暂停、减少动态和 WebGL 柔光降级；Afterglow 原作版权及 MIT 许可完整保留。

<img src="https://raw.githubusercontent.com/D-Robotics/digua-ui/main/assets/readme/glass-effects.png" alt="Digua UI 四组可操作玻璃特效组件" width="100%">

### Web 与手机，共享同一套设计秩序

<div align="center">
  <img src="https://raw.githubusercontent.com/D-Robotics/digua-ui/main/assets/readme/mobile.png" alt="Digua UI 390px 手机端首屏" width="320">
</div>

响应式布局覆盖 1440、768、390 与 375px；移动端保留完整品牌语义、44px 触控目标和无横向溢出的内容结构。

## AI 编程工具接入

门户首屏后的 `#ai` 提供三种可一键复制的任务预设：接入现有 React 项目、生成机器人控制台、审查并迁移页面。提示词会要求 AI 先识别工程，再安装、应用主题、遵守品牌边界并执行验证。

- `llms.txt`：为 AI 工具提供安装、稳定 API、质量规则和品牌权属上下文。
- `ai-manifest.json`：提供机器可读的版本、依赖、入口、能力、验证和官方信息来源。
- `docs/ai.md`：三种任务的完整使用说明与验收边界。

AI 工具不得把门户的 115 个目录条目当作 115 个独立 npm 组件，也不得把示例数据描述为真实集群数据。目录中有 30 个原创微交互和 12 个界面元素条目，另有 1 个条目包含六组状态微动效。全局搜索的 121 个可检索示例由 115 个目录条目与 6 套完整作品组成。玻璃平台的账户、金额、交易与通知均为虚构示例数据，不连接任何金融服务；四组玻璃组件和四个浮光组件属于门户“空间与玻璃”目录示例，不是新增正式 npm API。浮光播放器仅在用户主动点击后播放本地合成音频，不请求外部音频；Afterglow 原作版权与 MIT 许可见 `AFTERGLOW-LICENSE.txt`。

## 稳定 API

| 分组 | 导出 |
|---|---|
| 主题 | `DiguaProvider` / `useDiguaTheme` / `ThemeToggle` / `createDiguaTheme` / 三套 antd 主题 |
| 基础操作 | `Button` / `CopyButton` / `StatusBadge` |
| 表单 | `Input` / `PasswordInput` / `TextArea` / `Select` / `Switch` |
| 数据 | `DataGrid` / `MetricCard` / `Sparkline` / `EmptyState` |
| 导航与反馈 | `PageHeader` / `Sidebar` / `useFeedback` |
| antd 适配 | Form、DatePicker、Upload、Modal、Drawer、Tabs、Pagination、List 等复杂组件与对应类型 |

Digua 组件保留 antd 原有属性，并补充统一的标签、错误、空态和加载态。Select 与 DataGrid 保留泛型；DataGrid 直接继承 antd Table 的排序、筛选、固定列、展开行、虚拟滚动和分页能力。

完整属性说明见 [组件 API](docs/components.md)，主题覆盖见 [主题与令牌](docs/theming.md)。

## 主题

```tsx
<DiguaProvider defaultMode="system" compact>
  <App />
</DiguaProvider>
```

- `mode`：受控 `light | dark | system`。
- `defaultMode`：非受控初始模式。
- `compact`：组合 antd 紧凑算法，适合数据密集后台。
- `syncRoot`：默认同步根节点 `data-theme` 与 `color-scheme`，卸载时恢复原值。
- `theme`：覆盖 antd Token，不覆盖基础令牌的其他组件配置。

所有自定义组件消费 `--dg-*` CSS 变量；暗色通过 `[data-theme="dark"]` 覆盖语义层。业务代码不应另写品牌色值。

## 开源仓库结构

```text
digua-ui/
├── src/                    # 正式 React + TypeScript 包源码
│   ├── components/         # 品牌组件、Provider、DataGrid、业务组件
│   ├── antd.ts             # 经审计的 antd 稳定适配层
│   ├── theme.ts            # 主题算法与 Token 合并
│   └── styles.css          # 正式包样式，消费 tokens.css
├── tests/                  # 行为、类型场景与 axe 可访问性测试
├── tokens/                 # CSS / JSON 设计令牌
├── theme/diguaTheme.ts     # 旧版独立主题文件，保留兼容
├── index.html              # 115 个目录条目、6 套完整作品、4 组玻璃组件、4 个浮光组件与 AI 接入门户
├── assets/                 # 官方 Logo 位图及紧凑图形，权利不归 MIT 覆盖
├── llms.txt                # AI 工具上下文
├── ai-manifest.json        # 机器可读接入清单
├── scripts/                # 单文件、ZIP、npm 包、E2E 与 100 项审查
├── docs/                   # API、主题、AI 与发布文档
└── .github/workflows/      # CI 与 npm 发布流程
```

**展示门户中的 115 个目录条目不等于 115 个独立 npm 组件。** 正式包的稳定 API 以 `src/index.ts` 为准；尚未完成完整键盘、读屏和边界验证的展示效果不会进入稳定 API。

## 本地开发

```bash
npm ci
npm run typecheck
npm run test:coverage
npm run build
npm run test:compatibility
npm pack --dry-run
```

门户浏览器验收依赖通过 `requirements-dev.txt` 固定；首次运行需要安装 Chromium：

```bash
python3 -m pip install -r requirements-dev.txt
python3 -m playwright install chromium
python3 scripts/build.py
python3 -m http.server 8931 --bind 127.0.0.1
# 另一个终端：
npm run test:e2e
npm run test:review
```

质量门禁：

- 严格 TypeScript，不允许通过关闭检查绕过错误。
- Vitest + Testing Library 覆盖实际交互，不只测试快照。
- axe-core 检查 serious/critical 可访问性违规；真实浏览器 E2E 负责布局、对比度、键盘和 reduced-motion。
- 覆盖率阈值：语句/行/函数 80%，分支 70%。
- 构建后实际导入 ESM、require CJS，并检查类型、CSS 和必要导出。
- Node.js 18/20/22 CI 覆盖四组真实消费项目，验证安装、类型、浏览器构建与服务端渲染，并将 React/antd 控制台警告和 Button 配置属性 DOM 泄漏计为失败；发布工作流同样执行兼容矩阵。

## 展示门户

```bash
python3 scripts/build.py
python3 -m http.server 8931 --bind 127.0.0.1
# 打开 http://127.0.0.1:8931/dist/digua-ui.html
```

线上地址：https://digua-ai.d-robotics.cc/p/6prg4uhznd

展示站不加载第三方 JavaScript 或媒体网络资源；浮光运行时随单文件发行，音频由浏览器本地合成。React 组件包通过 peer dependencies 使用业务项目已有 React/antd，二者不混用依赖口径。

门户按“快速开始 → 完整作品 → 组件目录”组织，页内不再单设“接入指南”章节，顶部“GitHub 指南”直达正式仓库。六套完整作品只保留模板选项卡、桌面/移动视口和全屏；方向键、Home、End 可直接切换，没有自动巡览或组件回链。玻璃资产平台不再联动展开附属特效区，浮光联动展台作为第六套作品独立切换。

组件目录按用途分成八组，共 115 个条目，一次只展示一个真实组件；四组玻璃组件和四个浮光组件位于“空间与玻璃”分类。混合示例拆成独立条目，预览、代码与说明面板支持键盘切换。“代码”面板按真实 DOM 生成两空格缩进的多行 HTML，提供标签、属性、属性值与注释高亮；复制内容始终是不含高亮标记的源码。目录选择写入 URL 并支持刷新、分享及浏览器前进/后退；手机端目录默认收起，选择后自动回到详情。按 ⌘/Ctrl+K 可检索 115 个目录条目和六套完整作品，共 121 个可检索示例，Enter 直达并聚焦详情。

`python3 scripts/test_e2e.py` 覆盖 53 项确定性浏览器验收，包括三层顺序、GitHub 直达、旧《知我》与页内指南移除、目录与作品区、历史导航、多行代码和干净复制、全部 30 个原创微交互、四组玻璃组件、浮光联动、真实本地音频、PNG 尺寸与文件名、移动布局、可访问性、完整工程发行物、reduced-motion、reduced-transparency 和 WebGL 柔光降级。

首屏只保留全宽单行品牌主张，13 个字符以 42ms 错峰跳入并轻微回弹；快速开始和 AI 面板随滚动错峰呈现，玻璃平台环境光、材质实验台、折光卡片和通知进入均有明确降级，减少动态偏好下保留稳定内容与可操作状态。

门户采用统一的 Apple glass 材质令牌：顶栏、工作台、三步接入、组件表面、分类栏与模板浏览器使用半透明背景、背景模糊、细腻高光和柔和阴影。两层环境光缓慢漂移，滚动时形成小幅度景深变化；精确指针设备上另有跟随柔光，触屏不启用指针跟随。目录当前项和作品模板选项卡各使用一枚共享液态玻璃透镜，选中变化时连续移动、同步尺寸并短暂形变；透镜使用 SVG 折射与普通背景模糊回退，不拦截点击或改变键盘语义。减少动态偏好下停止漂移、跟随与透镜过渡，减少透明度偏好下回退为实色表面，强制颜色模式使用系统 Highlight 边框。

官方 Logo 使用透明 PNG：浅色界面显示黑色字标，深色界面显示白色字标，固定深色工作台始终使用白色紧凑图形，橙色圆点保持原色。字标与图形均内嵌到单文件发行版，原始官网 JPG 仅作为来源记录保留。

`python3 scripts/review_portal.py` 另执行 100 项全页确定性审查，覆盖官方品牌内容、三层阅读顺序、GitHub 接入入口、115 个目录条目、完整作品、格式化代码、桌面/移动布局、全部目录条目的 axe、动效降级、单文件资源和知识产权声明，报告输出到 `dist/portal-review-100.json`。

## 文档与项目治理

| 入口 | 内容 |
|---|---|
| [文档中心](docs/README.md) | 使用、主题、AI、发布与工程文档总导航 |
| [组件 API](docs/components.md) | 正式导出、属性与 antd 适配边界 |
| [主题与令牌](docs/theming.md) | 明暗主题、紧凑模式和品牌定制 |
| [贡献指南](CONTRIBUTING.md) | 开发环境、提交约定、测试与 PR 要求 |
| [发布流程](docs/releasing.md) | Semantic Versioning、质量门禁与可信发布 |
| [安全策略](SECURITY.md) | 漏洞报告与供应链边界 |

## 贡献与安全

- [贡献指南](CONTRIBUTING.md)
- [行为准则](CODE_OF_CONDUCT.md)
- [安全策略](SECURITY.md)
- [发布流程](docs/releasing.md)
- [更新日志](CHANGELOG.md)

## 品牌与知识产权

地瓜机器人、D-Robotics、旭日、RDK、官方 Logo 及相关标识的权利归深圳地瓜机器人有限公司或相关权利方所有，不在 Digua UI 代码的 MIT 许可范围内。官方 Logo 来源于 [地瓜机器人官网](https://d-robotics.cc/) 的公开页头资产；本仓库仅用于地瓜机器人内部产品设计与授权展示。未经权利方许可，不得修改、再分发、用于第三方品牌或暗示官方背书。

品牌内容以[官网关于页](https://d-robotics.cc/aboutDg)、[RDK 产品页](https://d-robotics.cc/rdk)和[开发者社区](https://developer.d-robotics.cc/)为准；门户中的业务指标均为示例数据，玻璃资产平台不连接任何真实账户或金融服务。

## License

代码采用 MIT © Digua Robotics；品牌资产保留全部权利。
