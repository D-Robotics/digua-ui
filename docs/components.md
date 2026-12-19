# 组件 API

正式 API 由 `src/index.ts` 导出。除下表新增属性外，组件继承对应 antd 属性；未列出的展示站效果不属于稳定 API。

## DiguaProvider

| 属性 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `mode` | `light \| dark \| system` | — | 受控主题模式 |
| `defaultMode` | 同上 | `light` | 非受控初始模式 |
| `onModeChange` | `(mode) => void` | — | ThemeToggle 或代码切换时触发 |
| `compact` | `boolean` | `false` | 组合 antd 紧凑算法 |
| `theme` | `ThemeConfig` | — | 覆盖 antd 主题，组件 Token 与基础配置合并 |
| `syncRoot` | `boolean` | `true` | 同步根节点主题并在卸载时恢复 |

`useDiguaTheme()` 返回 `mode`、`resolvedMode`、`setMode`。在 Provider 外调用会给出明确错误。

## Button

新增 `variant: solid | outline | ghost | link | danger` 与 `fullWidth`。默认关闭 antd 中文双字按钮的自动空格，避免读屏名称变成「执 行」；需要旧行为时可传 `autoInsertSpace`。加载时同时设置 `disabled` 和 `aria-busy`。

## Input / PasswordInput / TextArea / Select

共同新增：

| 属性 | 类型 | 说明 |
|---|---|---|
| `label` | `ReactNode` | 与控件 id 关联的标签 |
| `description` | `ReactNode` | 帮助文本，通过 `aria-describedby` 关联 |
| `error` | `ReactNode` | 错误文本，设置 `aria-invalid` 并优先于描述 |
| `required` | `boolean` | 原生必填语义与可见标记 |

Select 保留 `ValueType`、`OptionType` 泛型以及 antd 的搜索、多选、分组和远程加载能力。

## DataGrid&lt;RecordType&gt;

继承 `TableProps<RecordType>`，但要求显式提供 `rowKey`。

| 属性 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `error` | `Error \| string \| null` | — | 出现错误时用错误页替代表格 |
| `onRetry` | `() => void` | — | 在错误页展示重试按钮 |
| `emptyTitle` | `string` | `暂无数据` | 空态标题 |
| `emptyDescription` | `string` | 当前条件下… | 空态说明 |
| `ariaLabel` | `string` | `数据表格` | 外层 region 的可访问名称 |

分页默认开启页大小选择和总数；传 `pagination={false}` 可关闭。虚拟滚动、固定列、排序、筛选等直接使用 antd Table 对应属性。

## MetricCard

`title`、`value` 必填；`unit`、`trendValue`、`trendLabel`、`trendTone` 可选。`loading` 时显示 Skeleton 并隐藏旧值，避免把过期数据当作实时数据。

## Sparkline

| 属性 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `data` | `number[]` | 必填 | 数值序列；空数组显示空态 |
| `label` | `string` | 必填 | SVG 可访问名称 |
| `width` / `height` | `number` | 240 / 64 | SVG viewBox 尺寸 |
| `showArea` | `boolean` | `false` | 是否显示面积层 |

读屏可获取最小值、最大值与数据点数量，不要求用户辨认折线。

## CopyButton

`value` 为复制内容；`onCopy(value)` 在成功后触发，`onError(error)` 在失败后触发。按钮反馈区分成功与失败，不会在权限被拒绝时伪装成功。默认 2 秒后恢复初始文案，卸载时清理计时器。

## Sidebar

`menu` 接收 antd `MenuProps`；外层继承 `SiderProps`，另提供 `logo`、`footer`。折叠、键盘与菜单选择沿用 antd 实现。

## useFeedback

必须在 `DiguaProvider` 内使用，返回 antd App 上下文中的 `message`、`notification`、`modal` 实例，避免静态方法丢失主题和上下文。

## antd 适配层

Form、InputNumber、AutoComplete、Cascader、DatePicker、TimePicker、TreeSelect、Checkbox、Radio、Slider、Upload、Rate、Layout、Menu、Steps、Timeline、Tabs、Breadcrumb、Pagination、List、Descriptions、Alert、Modal、Drawer、Popconfirm、Result 等由 `src/antd.ts` 统一导出。它们不是简单别名包：使用时必须经过 `DiguaProvider` 或 `ConfigProvider + diguaTheme` 才能获得 Digua 品牌主题。
