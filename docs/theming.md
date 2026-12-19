# 主题与设计令牌

## 三层令牌

1. **基础色板**：`tokens/tokens.json` 与 `tokens/tokens.css`，定义品牌橙、橙黄、暖灰、间距、圆角、阴影和动效。
2. **语义变量**：`--dg-color-*`、`--dg-text-*`、`--dg-space-*` 等，供自定义组件和业务页面使用。
3. **antd Token**：`src/theme.ts` 将同一品牌语言映射到 Seed、Alias 和 Component Token。

修改品牌时先改令牌源，再同步 antd 主题，禁止只在某个组件中覆盖一个十六进制颜色。

## 暗色与系统模式

```tsx
<DiguaProvider defaultMode="system">
  <App />
</DiguaProvider>
```

Provider 监听 `prefers-color-scheme`；`resolvedMode` 始终是实际生效的 `light` 或 `dark`。`syncRoot={false}` 可用于微前端或不希望修改根节点的场景，此时宿主应自行在主题容器上设置 `data-theme`。

## 局部覆盖

```tsx
const brandTheme = {
  token: { controlHeight: 40 },
  components: {
    Button: { fontWeight: 600 },
  },
};

<DiguaProvider theme={brandTheme} compact>
  <App />
</DiguaProvider>
```

组件级覆盖会与 Digua 基础组件 Token 合并，不会意外清掉表格、标签等其他组件设置。

## 只使用 CSS 变量

```css
@import 'digua-ui/styles.css';

.my-panel {
  color: var(--dg-color-text);
  background: var(--dg-color-surface);
  border: 1px solid var(--dg-color-border);
  border-radius: var(--dg-radius-lg);
}
```

## 动效

常规反馈使用 160 / 320 / 640ms 令牌。组件动画只解释方向、状态或层级；`prefers-reduced-motion: reduce` 下关闭非必要动画。业务新增动效不得只改变布局属性，应优先使用 `transform` 和 `opacity`。
