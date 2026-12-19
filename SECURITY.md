# 安全策略

## 支持范围

仅最新 minor 版本接收安全修复。使用 antd、React 或浏览器原生能力时，下游项目仍有责任跟踪自身依赖的安全公告。

## 报告漏洞

请通过 GitHub 仓库的 **Security → Report a vulnerability** 私密报告，不要先创建公开 Issue。报告应包含：

- 受影响版本与浏览器/React/antd 版本。
- 可复现步骤和最小示例。
- 影响范围、是否涉及敏感数据或跨站脚本。
- 已知缓解方式（如有）。

维护者确认后应优先给出临时规避方案，再发布修复版本和安全说明。不要在补丁可用前公开利用细节。

## 供应链

- npm 发布只能由 `.github/workflows/release.yml` 通过 GitHub Actions OIDC Trusted Publisher 执行，并生成公开 provenance；不使用长期保存的 npm token。
- 禁止提交 token、Cookie、内部接口凭据和客户数据。
- 新运行时依赖必须说明必要性并经过审查。
- 发布产物通过 `npm pack --dry-run` 和构建后导入测试检查。
