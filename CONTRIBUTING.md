# 贡献指南

## 环境

完整源码开发使用 Node.js 20+，包管理器使用 npm；正式包消费环境支持 Node.js 18+。克隆后执行：

```bash
npm ci
npm run check
```

门户浏览器验收还需要 Python 3.11+、Playwright 和 Pillow：

```bash
python3 -m pip install -r requirements-dev.txt
python3 -m playwright install chromium
```

仓库统一使用 `.editorconfig` 约定的 UTF-8、LF 和两个空格缩进（Python 为四个空格）。不要提交 `node_modules/`、`lib/`、`dist/`、`coverage/`、本地截图、临时消费项目或凭据。

文档导航见 [docs/README.md](docs/README.md)。

## 开发原则

- 复杂交互优先复用 antd 5/6 的兼容 API，不重写表格、日期、弹层等高风险能力。
- 新组件必须说明使用场景、键盘行为、加载/错误/空态和响应式边界。
- 所有颜色、间距、圆角与动效消费 `--dg-*` 令牌，不写孤立品牌色。
- React 和 antd 只作为 peer dependencies，新增运行时依赖必须单独评审。
- 展示站实验效果进入 `src/` 前，必须补齐类型、文档、键盘、读屏和测试。

## 提交前检查

```bash
npm run typecheck
npm run test:coverage
npm run build
npm run test:compatibility
npm pack --dry-run
```

门户变更还需要先执行 `python3 scripts/build.py` 并启动本地静态服务，再运行：

```bash
npm run test:e2e
npm run test:review
```

行为测试优先于快照。异步状态要断言最终 UI，不用固定延时掩盖竞态。修改 antd 包装层时，应检查原生属性是否仍能透传。

## Pull Request

PR 需要包含：变更目的、影响范围、测试结果、截图（视觉变更）和迁移说明（API 变更）。不要在同一 PR 中混入无关格式化或历史产物。

提交信息建议使用 Conventional Commits：`feat:`、`fix:`、`docs:`、`test:`、`chore:`、`refactor:`。

## 完成定义

- CI 全绿，覆盖率不低于既有阈值。
- 新 API 已导出并写入 `docs/components.md`。
- 用户可感知变化已写入 `CHANGELOG.md`。
- 无未替换占位符、临时调试代码、截图或本地产物进入 npm 包。
- 审查者能够在不询问作者的情况下安装、运行并验证变更。
