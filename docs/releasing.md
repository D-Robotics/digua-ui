# 发布流程

## 发布前

1. 确认 `package.json` 的 `name`、`version`、`repository`、`homepage` 与 npm 组织权限。
2. 更新 `CHANGELOG.md`，只写用户可感知的变化和迁移方式。
3. 在干净工作区执行 `npm ci && npm run check`。
4. 执行 `npm pack --dry-run`，检查文件清单和包体积。
5. 在至少一个 React 18 + antd 5 的真实业务项目安装 tarball 验证。

## 版本规则

遵循 Semantic Versioning：

- patch：兼容的问题修复、样式细节和文档。
- minor：向后兼容的新组件、新属性。
- major：删除导出、属性语义变化、peer dependency 主版本变化。

正式包的 API 以 `src/index.ts` 为准。展示站新增实验效果不要求升 major，但将效果新增到正式包至少需要 minor。

## GitHub 发布

推送 `v1.0.0` 形式的标签会触发 `.github/workflows/release.yml`。工作流先重新执行完整检查，再使用 `NPM_TOKEN` 发布，并附加 provenance。

仓库需要配置：

- `NPM_TOKEN`：具有 `@digua` 组织发布权限的 npm Automation token。
- GitHub Actions 的 `id-token: write` 权限，用于 provenance。
- npm 包不存在时，先由组织管理员确认 scope 与公开访问策略。

禁止把 token 写入仓库、日志、README 或本地工作区记忆。

## 发布后

1. 在消费项目执行全新安装，不依赖缓存验证。
2. 核对 npm 页面、类型提示、ESM/CJS 和 CSS exports。
3. 更新展示门户版本与安装命令。
4. 创建 GitHub Release，正文使用本次 CHANGELOG 内容。
