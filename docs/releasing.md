# 发布流程

## 发布前

1. 确认 `package.json` 的 `name`、`version`、`repository`、`homepage` 与 npm 组织权限。
2. 更新 `CHANGELOG.md`，只写用户可感知的变化和迁移方式。
3. 在干净工作区执行 `npm ci && npm run check`。
4. 执行 `npm pack --dry-run`，检查文件清单和包体积。
5. 执行 `npm run test:compatibility`，用全新消费项目验证最低依赖组合、React 18 + antd 5、React 19 + antd 5、React 19 + antd 6；不得使用 `--force` 或 `--legacy-peer-deps` 绕过 peer 依赖解析。
6. 检查 `dist/compatibility-report.json`，确认正常安装、ESM/CJS 导入、Provider/Button/DataGrid 静态渲染、TypeScript、浏览器构建、CSS 和令牌入口全部通过。CI 另在 Node.js 18/20/22 执行同一矩阵。

## 版本规则

遵循 Semantic Versioning：

- patch：兼容的问题修复、样式细节和文档。
- minor：向后兼容的新组件、新属性。
- major：删除导出、属性语义变化、peer dependency 主版本变化。

正式包的 API 以 `src/index.ts` 为准。展示站新增实验效果不要求升 major，但将效果新增到正式包至少需要 minor。

## GitHub 发布

推送 `v1.0.0` 形式的标签会触发 `.github/workflows/release.yml`。工作流先重新执行完整检查，再通过 GitHub Actions OIDC 可信发布到 npm，不需要长期保存 npm token。公共仓库与公共包会自动生成 provenance（来源证明）。如果标签对应的版本已经存在，工作流会跳过重复发布。随后工作流构建单文件门户和源码 ZIP，并使用 GitHub Actions 内置令牌创建对应 Release、上传 ZIP 与 TGZ；同名附件只在明确重跑同一标签时覆盖。

npm 包设置中的可信发布方必须准确填写：

- Organization or user：`D-Robotics`
- Repository：`digua-ui`
- Workflow filename：`release.yml`
- Allowed actions：允许 `npm publish`

工作流使用 GitHub 托管 runner、Node.js 22.14.0+，并在发布前安装 npm CLI 11.10.0+。仓库需要保留 `id-token: write` 与 `contents: write` 权限，分别用于 npm 可信发布和 GitHub Release。禁止把 token 写入仓库、日志、README 或本地工作区记忆。

## 发布后

1. 在消费项目执行全新安装，不依赖缓存验证。
2. 核对 npm 页面、类型提示、ESM/CJS 和 CSS exports。
3. 更新展示门户版本与安装命令。
4. 核对工作流创建的 GitHub Release、ZIP/TGZ 附件及其与本地发行文件的 SHA-256；需要补充说明时使用本次 CHANGELOG 内容。
