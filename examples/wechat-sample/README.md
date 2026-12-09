# 微信示例

演示 `@mini-dev/lifecycle` 在微信原生小程序中的两种接线方式。API 与概念说明见 [`packages/lifecycle/README.md`](../../packages/lifecycle/README.md)。

## 1. 运行

1. 在仓库根目录执行 `pnpm install` 与 `pnpm build`。
2. 在本目录执行 `npm install`（依赖 `@mini-dev/lifecycle` 通过 `file:` 引用本地库包）。
3. 用微信开发者工具打开本目录，执行「工具 → 构建 npm」。库包修改后需重新构建 npm。

## 2. 示例结构

同一组 App 与页面同时接入两个独立的 `Lifecycle` 实例，配置相同（`lifecycle/options.js`，`maxHistory: 10`）：

| 实例 | 文件 | 接线方式 |
|---|---|---|
| `manualLifecycle` | `lifecycle/manual.js` | App 在 `onShow` / `onHide` 中显式调用 `onAppShow` / `onAppHide`；页面在 `onLoad` / `onShow` / `onHide` / `onUnload` 中显式调用 `onPageLoad` / `onPageShow` / `onPageHide` / `onPageUnload` |
| `hookedLifecycle` | `lifecycle/hooked.js` | 通过 `@mini-dev/hook` 的 `create(App)` / `create(Page)` 创建 `HookedApp` / `HookedPage`，并装配 `createAppLifecycleHook` / `createPageLifecycleHook` |

`HookedApp` / `HookedPage` 是包装构造器，不调用 `mount` 覆盖全局 `App` / `Page`；只有用它们注册的 App 与页面会被 Hook 接线。示例中 `app.js` 与各页面都使用包装构造器注册，同时在方法体内保留手动接线，因此两个实例观察到的是同一组生命周期。

页面 `extra` 统一取自页面实例的 `lifecycleExtra`：首页在 Page 选项中声明，详情页在 `onLoad` 中按层级设置。

## 3. 页面与操作

| 页面 | 内容 |
|---|---|
| `pages/index` | 两个实例各一张卡片并列展示，卡片内包含当前显示事件与历史访问时间线；下方为页面实例状态面板；顶部显示两者记录是否一致；提供打开详情页、仅 `reset()`、`reset()` + `wx.reLaunch` 三个操作 |
| `pages/detail` | 当前显示事件与页面实例状态面板；可逐层打开新的详情页（每层是新页面实例）、返回上一页、直接返回首页 |

各显示原因的触发方式：

| 原因 | 操作 |
|---|---|
| `enter` 新来到 | 打开详情页；或 `reset()` + `reLaunch` 后的新首页 |
| `return` 回到 | 从详情页返回 |
| `resume` 应用恢复 | 切到后台后再返回 |
| `unknown` 无法判断 | 首页点击「仅开启新会话」，打开详情页再返回：首页实例创建于上一会话 |

页面实例状态面板列出最近加载的 8 个页面实例，逐个调用两个实例的 `getPageState(page)` 并排展示。可观察的状态变化：

| 操作 | 面板中的变化 |
|---|---|
| 打开详情页 | 首页变为「已隐藏」，新详情页为「显示中」 |
| 从详情页返回 | 详情页变为「已卸载」（只触发 `onUnload`，不经过「已隐藏」），首页恢复「显示中」 |
| 切到后台再返回 | 当前页面经历「已隐藏」后恢复「显示中」；面板在 `onShow` 时刷新，只能看到恢复后的状态 |

`getPageState` 需要页面实例作为参数，而库内部的 `WeakMap` 无法枚举，已卸载页面也不在 `getCurrentPages()` 中，因此示例在页面 `onLoad` 时通过 `utils/page-tracker.js` 自行保留页面实例引用。业务项目通常只查询当前页面（`getPageState(this)`），不需要这一步。

展示数据由 `utils/view.js` 从两个实例的 `snapshot()` 与 `getPageState()` 生成；一致性比较的内容为会话 ID、显示原因、页面路由、`pid`、来源 `pid` 与页面实例状态，不比较时间戳。

## 4. 在业务项目中使用

实际项目只需选择其中一种接线方式，不要让同一个实例既手动接线又 Hook 接线，否则同一次生命周期会被记录两次。若希望所有页面无需替换构造器，可对包装构造器调用 `mount('App')` / `mount('Page')` 替换全局方法（需在 `App()` 调用之前执行），但 `@mini-dev/hook` 文档不建议覆盖框架内置方法。
