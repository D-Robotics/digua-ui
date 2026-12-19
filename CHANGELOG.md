# Changelog

## v1.1.2 · 2026-12-19

### antd 5.10–5.16 Button 兼容修正

- 修复 antd 5.17 之前不识别 Button `autoInsertSpace` 属性而产生的 React 未知属性警告；5.10–5.16 使用同期支持的 `ConfigProvider.autoInsertSpaceInButton`，5.17+ 与 6.x 使用组件属性，避免新版弃用警告。
- 保留中文双字按钮默认不插入空格的读屏行为，并允许通过 `autoInsertSpace` 显式恢复；配置属性不会泄漏到 DOM。
- 兼容矩阵新增控制台警告与 DOM 属性泄漏断言，任一 React/antd 警告都会使对应消费项目失败；最低版本及 React 18/19、antd 5/6 组合均通过 ESM/CJS 渲染验证。

## v1.1.1 · 2026-12-19

### 安装兼容范围扩展

- 正式包运行下限由 Node.js 20 放宽至 Node.js 18，React 保持 18/19，antd 5 最低版本由 5.26 放宽至 5.10，同时继续支持 antd 6。
- 修复 antd 5.10 没有新版 `SliderProps` 导出导致的类型入口错误，改用新旧版本均存在的 `SliderSingleProps | SliderRangeProps` 联合类型。
- 新增真实消费项目兼容矩阵：React 18.0.0 + antd 5.10.0、React 18 + antd 5 最新版、React 19 + antd 5 最新版、React 19 + antd 6 最新版。每套均执行正常 npm peer 解析、ESM/CJS 导入、Provider/Button/DataGrid 服务端渲染、TypeScript、浏览器构建、CSS 与令牌入口检查，不使用强制安装参数。
- CI 在 Node.js 18/20/22 执行同一兼容矩阵，发布工作流增加兼容门禁；门户、AI 清单、安装文档和离线包同步新范围。
- 修复控制台模板「已完成」状态的文字对比度，浅色由 3.03:1 提升至 5.00:1，深色为 7.96:1；浏览器审计改为真实状态等待与稳定帧检查，并输出具体违规节点。

## v1.1.0 · 2026-12-19

### 界面作品集文案更新

- 首屏宣言经多组意象比较后定为「让机器的复杂，落成指尖的清澈」，副文案以「以组件为字，以交互为句」阐述组件作品集，同时保留旭日、RDK、门户、控制台与开发者工具的实际产品语境。
- 页面标题、分享描述、页尾口号与 README 统一作品集表达；地瓜机器人官方品牌使命和知识产权声明保持不变。

### 苹果风毛玻璃与动态光场更新

- 展示门户从工业编辑式极简转为苹果风精致极简：浅色使用柔和中性灰，深色使用近黑，收敛标题字重、圆角、边框与阴影，保留地瓜橙作为唯一关键强调。
- 顶栏、算力工作台、三步接入、AI 面板、组件表面、分类栏和模板浏览器统一为半透明毛玻璃材质，加入背景模糊、细腻高光与环境色阴影；移除首屏工业网格和实心橙色侧块。
- 新增两层缓慢漂移的环境光、随滚动变化的轻微景深，以及精确指针设备上的跟随柔光；触屏不启用指针跟随，reduced-motion 停止全部新增动态，减少透明度偏好回退为实色表面。
- 修复平板光晕造成的 8px 横向溢出与两处模板小字对比度不足；100 项全页审查、31 项浏览器回归、32 项组件与 axe 测试、类型检查和正式包构建均通过。

### 透明品牌与首屏节奏更新

- 官方 Logo 去除白色底色，提供黑色与白色透明字标及紧凑图形；浅色与深色界面自动切换，固定深色工作台保持白色图形，橙色圆点不做反色。
- 首屏主按钮改为直接复制完整安装命令，保留下滑查看三步接入；新增标题逐字入场、工作台揭幕、曲线绘制、状态脉冲、图表扫描与滚动指示。
- 快速开始三步卡片与 AI 接入面板加入滚动错峰呈现；所有新增动效仅在允许动态效果时启用，减少动态偏好下直接呈现完整内容。
- 100 项全页审查新增透明通道、白色暗色字标、首屏双复制入口与完整 reduced-motion 检查；31 项浏览器回归、32 项组件与 axe 测试、类型检查及正式包构建继续通过。

### 品牌信息架构与 AI 接入更新

- 使用地瓜机器人官网公开页头的官方 Logo 与品牌图形，首屏、产品语境、模板和页尾围绕旭日芯片、RDK 套件、RDK OS、NodeHub、RDK Studio 与 Cloud 组织内容。
- 首屏后新增 60 秒快速开始：安装、主题应用、质量验证三步路径；AI 助手提供现有项目接入、机器人控制台生成、页面审查迁移三种一键复制任务。
- 新增 `llms.txt`、`ai-manifest.json` 与 AI 接入文档，明确正式 API、演示数据、验证和品牌资产边界。
- 页尾与 README 增加品牌权属声明：代码 MIT 不覆盖官方 Logo、名称与相关标识，未经授权不得修改、再分发或暗示官方背书。
- 首屏实时状态口径改为可交互演示，明确标注示意数据；新增 `scripts/review_portal.py`，以 100 项确定性检查覆盖全页信息架构、交互、响应式、axe 和发布合规。

### 门户视觉与业务模板更新

- 首屏重构为编辑式品牌排版与可切换的实时算力工作台，统一全站导航、字阶、组件表面、数据图表和明暗主题。
- 新增机器智能门户、算力控制台、开发者个人中心、模型产品平台四套完整业务模板；支持桌面/移动视口、全屏审查、控制台导航、算法分类与关键词过滤。
- 新增 ⌘/Ctrl+K 组件与模板搜索、键盘结果定位、安装命令一键复制；分类筛选保持阅读位置，分类栏离开组件区后自动收起。
- 移除按钮扫光与卡片无意义浮起，收敛为边缘、材质和状态反馈；修复快速主题/共享元素过渡中止、平板首屏溢出和 sticky 分类栏遮挡。
- 浏览器验收扩展到 31 项，覆盖四套模板移动布局、全屏、过滤、搜索、连续过渡及首屏/模板稳定帧 axe 审计；组件及 axe 32 项测试继续全绿。

## v1.0.0 · 2026-12-19

- 新增可发布的 `digua-ui` React + TypeScript 包，提供 ESM、CJS、类型声明、独立样式和 `theme` / `tokens.json` exports；React、antd 作为 peer dependencies。
- 正式 API 包含 DiguaProvider、三套 antd 主题、Button、Input、Select、Switch、DataGrid、MetricCard、Sparkline、Sidebar、反馈与复杂 antd 组件适配层；展示门户继续保留 71 个组件与交互示例。
- DataGrid 直接继承 antd Table 的泛型、排序、筛选、固定列、展开行、虚拟滚动和分页能力，补充统一加载、错误、重试和空态。
- 新增严格类型检查、32 项行为与 axe 测试、覆盖率门禁、构建后 ESM/CJS 导入验证和 npm 文件清单检查。
- 测试链升级 Vitest 5.1.2 并覆盖 esbuild 0.28.2，npm audit 检查为 0 个已知漏洞。
- 修复中文双字按钮自动插入空格造成的读屏名称问题；加载按钮同时具备 disabled 与 aria-busy 语义。
- 新增组件 API、主题、贡献、安全、发布文档，Issue/PR 模板以及 Node 20/22 CI 和 npm provenance 发布工作流。

## v0.7.0 · 2026-12-19

- 参考「让网页更有高级感的动效」70 秒视频抽帧及对应前端效果词典，建立统一 Premium interaction layer，不新增运行时依赖。
- 基础组件系统升级：按钮内高光 / 局部涟漪 / 按压反馈、输入与 Select 表面激活、Switch 与 Check 精细状态、Tag 微高光、表格行反馈、分页实色选中态，以及 Segmented、OTP、Upload、Rate、Date、Dropdown、Sidebar、List 的统一微交互。
- 全站新增阅读进度、共享指针追光、主题按钮圆形扩散、标题 Blur Reveal、表格排序 FLIP 连续重排；弹窗增加景深与模糊收敛，暗色和移动端沿用同一材质语言。
- 新增 `styles/premium.css` 与 `scripts/premium.js`；减少动态效果模式关闭非必要动画，触屏关闭悬停追光。
- 验收扩展至 27 项，新增主题过渡、阅读进度、追光、涟漪、表格 FLIP 断言。

## v0.6.1 · 2026-12-19

- Scene Lens 删除人形机器人、机械臂及胸前标志，重绘为正面、平面化的「数据流—RDK S100 算力核心—边缘网络」精密矢量图谱；保留品牌区、1.35 倍镜头放大、拖动与键盘交互。
- Glass Token 取消固定 300px 高度，标签列改为响应式 Grid，修复手机端文字换行后最后一行溢出卡片约 31px 的问题。
- 浏览器验收增加 Glass Token 桌面 / 移动端内容边界断言，总计 25 项。

## v0.6.0 · 2026-12-19

- 依据 16 种 UI 动效方法重新审计全站：删除 Chip 3D、Tilt、Flip、Cube、Stack、Push、Float 与 Click Spark，移除对应模板、样式、交互和 Three.js 运行时依赖。
- 新增 Shared Element、Dynamic Island、Scroll Story、Expandable Search、Text Scramble、Typewriter 六个连续性交互组件；保留 Scene Lens 作为品牌空间记忆点。
- Portal 改为无侧转角度的平面共享元素重排；首屏取消倾斜，磁吸幅度降为 18%，Border Beam 降为 7 秒一周。
- 组件总数调整为 71 个精选组件、9 大分类；运行时无第三方 JavaScript 依赖，新增交互完整支持键盘和 reduced-motion。

## v0.5.2 · 2026-12-18

- Scene Lens 左上角加入地瓜机器人品牌标志与「地瓜机器人 · LAB EXPLORER」品牌区。
- 中央机器人胸前由文字标识升级为同一地瓜品牌标志，统一组件内外的品牌识别。

## v0.5.1 · 2026-12-18

- 新增 Scene Lens 场景镜头滑块：地瓜机器人实验场矢量场景、圆形取景器、1.35 倍局部放大、探索数值与工序联动。
- 支持原生 Range 拖动、键盘方向键、工序快捷定位、ResizeObserver 尺寸同步与 reduced-motion 降级；无图片或新增运行时依赖。
- 组件总数 73，3D 分类增至 8 个组件。

## v0.5.0 · 2026-12-18

- 组件总数从 42 扩展到 72，分类调整为 9 类，补齐 Form、InputNumber、Password、OTP、AutoComplete、Cascader、DatePicker、Upload、Rate、Sidebar、Grid、Steps、Timeline 等企业级组件。
- 数据区新增 DataGrid、List、Description、LineChart、BarChart、DonutChart；反馈区新增 Popconfirm、Notification、Result。
- 新增 Dashboard、Login、Portal 三个完整业务区块，以及 Float 多层 3D 悬浮视差组件。
- 全站增加滚动错峰、分类切换过渡、门户共享元素过渡和键盘方向键操作。
- 接入指南新增 curl 单文件下载、完整工程 ZIP 下载与 AI 接入提示词；新增可复现的 `scripts/build.py` 构建脚本。

## v0.4.0 · 2026-12-18

- 新增「动效」分类 7 个组件：Spotlight 聚光卡、Border Beam 光束边框、Magnetic 磁吸按钮、Click Spark 点击迸溅、Marquee 跑马灯、Split Text 逐字入场、Number Ticker 数字滚动。组件总数 42。
- Hero 升级：大标题逐字入场、指标数字滚动、Aurora 极光背景层。
- 补齐开源工程文件：LICENSE（MIT）、CHANGELOG。
- 动效组件全部零依赖，CSS 动画优先，reduced-motion 全量降级。

## v0.3.0 · 2026-12-18

- 公司级组件目录：分类切换栏（sticky 毛玻璃胶囊），支持基础 / 3D / 毛玻璃 / 数据 / 反馈单类聚焦。
- 全组件统一「伪 3D 悬浮」：62% 半透明玻璃面、下方品牌橙光晕、hover 浮起 + 表面实化。
- 毛玻璃拆为独立分类；排版对齐（卡片高度、间距、字阶）。

## v0.2.0 · 2026-12-18

- 新增 3D 与毛玻璃 9 个组件：WebGL BPU 芯片（Three.js）、Tilt / Flip / Cube / Push / Stack、Glass Metrics / Dock / Sheet。
- 低码复制：组件级自包含代码模板。
- 组件总数 35。

## v0.1.0 · 2026-12-18

- 首版：设计令牌源（tokens.css / tokens.json）、antd 5 主题包（light / dark / compact）、26 个基础组件、明暗双主题。
- 品牌色实测自 d-robotics.cc：主橙 #FF5125、橙黄 #FE7D03、深橙 #F93700。
