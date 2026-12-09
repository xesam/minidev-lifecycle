# @mini-dev/lifecycle

请先阅读仓库根目录 [`README.md`](../../README.md) 了解项目，再阅读 [`AGENTS.md`](../../AGENTS.md) 中的概念与已确认行为。

## 当前实现入口

- `createLifecycle({ maxHistory, resolvePageInfo, warn })` 创建独立生命周期上下文。
- 页面在 `onShow` 调用 `lifecycle.onPageShow(this, info?, reason?)`，在 `onHide` 调用 `lifecycle.onPageHide(this, info?)`。可在 `createLifecycle({resolvePageInfo})` 时配置共用页面信息提取函数。
- 应用在 `onHide` / `onShow` 调用 `lifecycle.onAppHide()` / `lifecycle.onAppShow()`。
- `getCurrent()`、`getHistory()`、`snapshot()` 读取事件快照。
- `createPageLifecycleHook(lifecycle, options)` 返回可由宿主通过 `MiniHook._Page.use(...)` 装配到 `@mini-dev/hook` 的 Page decoration。
- 页面来源通过导航前调用 `lifecycle.navigate(kind, from, to)` 提示；无法关联时事件来源/原因标记为未知。
- 外部入口或 `reLaunch` 前由宿主调用 `lifecycle.startSession()` 清空旧会话。

API 仍处于首版实现阶段，Hook 接线与跨平台识别边界见根目录 `AGENTS.md` 的待评审选择。
