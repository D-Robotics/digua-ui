# Digua UI 文档中心

这里汇总组件包、设计系统、AI 接入和工程治理文档。第一次使用时，先从 [README 的安装与快速开始](../README.md#快速开始) 开始。

## 使用文档

| 文档 | 内容 |
|---|---|
| [组件 API](components.md) | 正式导出、属性、数据组件与 antd 适配边界 |
| [主题与令牌](theming.md) | 明暗主题、紧凑模式、CSS 变量和品牌定制 |
| [AI 编程工具接入](ai.md) | 接入现有项目、生成控制台和迁移页面的任务模板 |
| [发布流程](releasing.md) | 版本规则、质量门禁、Trusted Publisher 与发布后核验 |

## 工程文档

- [贡献指南](../CONTRIBUTING.md)：开发环境、提交约定、测试和 Pull Request 要求。
- [安全策略](../SECURITY.md)：漏洞报告、支持范围和供应链边界。
- [行为准则](../CODE_OF_CONDUCT.md)：社区协作规范。
- [更新日志](../CHANGELOG.md)：按版本记录用户可感知变化。
- [AI 机器上下文](../llms.txt)：安装、稳定 API 和示例数据边界。
- [AI 清单](../ai-manifest.json)：机器可读的版本、入口和验证信息。

## 工程结构

```text
digua-ui/
├── src/                 # 正式 React + TypeScript 组件包
├── tests/               # 组件行为、类型场景与 axe 测试
├── tokens/              # CSS / JSON 设计令牌
├── docs/                # 使用、主题、AI 与发布文档
├── scripts/             # 构建、包验证、浏览器验收和兼容矩阵
├── assets/              # 品牌与 README 视觉资产，权利不归 MIT 覆盖
├── styles/              # 展示门户样式
├── index.html           # 展示门户与真实交互示例
└── .github/             # CI、可信发布、Issue 和 PR 模板
```

`src/` 是稳定组件包边界；`index.html`、`styles/` 和门户脚本中的展示效果不会在未完成独立验收前自动进入 npm API。门户中的指标均为示例数据。

## 质量验证

```bash
npm ci
npm run check
npm run test:compatibility

python3 -m pip install -r requirements-dev.txt
python3 -m playwright install chromium
python3 scripts/build.py
python3 -m http.server 8931 --bind 127.0.0.1
# 另一个终端执行：
npm run test:e2e
npm run test:review
```

覆盖率门禁、ESM/CJS 导入、类型声明、CSS 与令牌入口由 `npm run check` 验证；真实消费组合由兼容矩阵验证；浏览器交互、响应式和 reduced-motion 由门户验收覆盖。
