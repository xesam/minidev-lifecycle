# @mini-dev/lifecycle

小程序页面生命周期上下文增强：识别页面显示原因（新来到页面、回到页面、应用恢复），查询页面实例的生命周期状态，并维护有界的历史访问事件。

## 1. 背景

页面的 `onShow` 会在多种情况下触发：首次打开页面、从上层页面返回、小程序从后台恢复。业务若只根据 `onShow` 决定是否展示广告、刷新内容或恢复状态，无法区分用户是「新来到页面」还是「回到页面」。

本库为每次页面显示标注原因，并记录会话内的访问历史。展示广告等具体策略由业务决定，不属于本库职责。本库不拦截导航 API，也不需要在导航前通知。

## 2. 安装

```bash
npm install @mini-dev/lifecycle
```

安装后在小程序开发者工具中执行「构建 npm」。

## 3. 使用

### 3.1 显式接线

```js
// lifecycle.js
const {createLifecycle} = require('@mini-dev/lifecycle');

module.exports = createLifecycle({maxHistory: 20});
```

页面 ID 默认从页面实例读取：微信、抖音调用 `getPageId()`，支付宝读取 `$id`。如需自定义，传入 `getPageId`，可与内置的 `defaultGetPageId` 组合：

```js
const {createLifecycle, defaultGetPageId} = require('@mini-dev/lifecycle');

module.exports = createLifecycle({
    getPageId(page) {
        return page.customPageId !== undefined ? page.customPageId : defaultGetPageId(page);
    }
});
```

```js
// app.js
const lifecycle = require('./lifecycle');

App({
    onShow() {
        lifecycle.onAppShow();
    },
    onHide() {
        lifecycle.onAppHide();
    }
});
```

```js
// pages/home/index.js
const lifecycle = require('../../lifecycle');

Page({
    onLoad() {
        lifecycle.onPageLoad(this);
    },
    onShow() {
        const event = lifecycle.onPageShow(this, {name: 'home'});
        if (event && event.reason === 'enter') {
            // 仅在新来到页面时执行，例如展示广告
        }
    },
    onHide() {
        lifecycle.onPageHide(this);
    },
    onUnload() {
        lifecycle.onPageUnload(this);
    }
});

// 任意时刻查询页面实例的生命周期状态：'loaded' | 'shown' | 'hidden' | 'unloaded'
lifecycle.getPageState(page);
```

### 3.2 通过 @mini-dev/hook 装配

本库提供符合 `@mini-dev/hook` decoration 接口的接入函数，由宿主自行装配，本库不依赖 `@mini-dev/hook` 运行。装配需在 `App()` 调用之前执行；启用后不要再在页面和 App 中显式接线，否则同一次生命周期会被重复处理，重复的 `onShow` 会产生 `unknown` 事件并覆盖当前事件。

```js
const MiniHook = require('@mini-dev/hook');
const lifecycle = require('./lifecycle');
const {createPageLifecycleHook, createAppLifecycleHook} = require('@mini-dev/lifecycle');

MiniHook._App.use(createAppLifecycleHook(lifecycle)).mount('App');
MiniHook._Page.use(createPageLifecycleHook(lifecycle, {
    getExtra(page) {
        return page.lifecycleExtra;
    }
})).mount('Page');
```

### 3.3 reLaunch 与会话

`wx.reLaunch` 不会触发 `App.onLaunch`，库无法区分它与单页栈的 `redirectTo`。如需在 `reLaunch` 时开启新会话，在调用前执行 `reset()`；未调用时历史照常保留。

```js
lifecycle.reset();
wx.reLaunch({url: '/pages/home/index'});
```

## 4. 概念

### 4.1 显示原因

| `reason` | 含义 | 计入历史 |
|---|---|---|
| `enter` | 新来到页面：新的页面实例首次显示（`navigateTo`、`redirectTo`、`reLaunch`、首次切换到 Tab 页） | 是 |
| `return` | 回到页面：已有页面实例再次显示（`navigateBack`、切换到已有 Tab 页） | 是 |
| `resume` | 应用恢复：小程序从后台回到前台，当前页面再次显示 | 否 |
| `unknown` | 无法可靠判断，不推测原因与来源（同一实例未经 `onHide` 重复显示；`reset()` 之前的实例在新会话中再次显示；已卸载的实例再次显示） | 否 |

判断过程：

```mermaid
flowchart TD
    S[页面 onShow] --> X{已卸载?}
    X -- 是 --> U[unknown]
    X -- 否 --> A{该页面实例<br/>首次显示?}
    A -- 是 --> E[enter]
    A -- 否 --> D{该实例在本会话<br/>显示过?}
    D -- 否，reset 之前的实例 --> U[unknown]
    D -- 是 --> B{App 进入过后台<br/>且仍是同一页面?}
    B -- 是 --> R[resume]
    B -- 否 --> C{该页面此前<br/>触发过 onHide?}
    C -- 是 --> RT[return]
    C -- 否 --> U
```

### 4.2 页面信息

事件中的页面信息为 `{pid, route, extra?}`：

- `pid`：平台页面 ID（`string | number`），通过 `getPageId` 配置从页面实例读取。同一实例保持不变，同一路由的不同实例互不相同；业务可用 `this.getPageId()` / `this.$id` 与事件中的 `pid` 对应。`pid` 必须是非空字符串或有限数字。
- `route`：从页面实例的 `route` 属性读取。
- `extra`：接线时传入的业务附加信息，绑定到页面实例；后续未传时沿用原值。事件中保存其浅拷贝。

库以 `pid` 识别页面实例（内部统一转换为 string，`1` 与 `'1'` 视为同一页面，事件中的 `pid` 保持首次接线时的原始值），不保存页面对象引用，也不在页面对象上写入属性。读取不到 `pid` 或 `pid` 无效（空字符串、`NaN`、`Infinity`）时忽略本次接线并打印警告。

### 4.3 页面生命周期状态

| 状态 | 含义 |
|---|---|
| `loaded` | 已触发 `onLoad`，尚未显示 |
| `shown` | 最近一次为 `onShow` |
| `hidden` | 最近一次为 `onHide`（含 App 进入后台） |
| `unloaded` | 已触发 `onUnload`，之后不再变化；只保留最近 50 个已卸载页面，更早的返回 `undefined` |

`navigateBack` / `redirectTo` 关闭页面时只触发 `onUnload`，状态会从 `shown` 直接变为 `unloaded`。状态与会话无关，`reset()` 不改变状态。未接入 `onLoad` 时，页面在首次 `onShow` 后才能查询到状态；**必须接入 `onUnload`**：页面记录在 `onUnload` 时释放；未接入时记录不会释放，已关闭的页面停留在之前的状态，存活记录超过 100 条时库会淘汰最早的记录并打印警告。

### 4.4 历史访问事件与会话

- 历史只记录 `enter` 与 `return`，按时间顺序排列。当前事件单独通过 `getCurrent()` 提供；历史上限 `maxHistory` 含当前事件在内，超出时移除最早的事件，当前事件不会因此丢失。`maxHistory: 0` 时不保留历史，当前事件仍可获取。
- 历史描述实际访问，不等同于当前页面栈：被 `redirectTo` 替换的页面，其事件仍保留在历史中。
- 冷启动自然开启新会话；调用 `reset()` 开启新会话并清空历史。

## 5. API

| API | 说明 |
|---|---|
| `createLifecycle(options?)` | 创建 `Lifecycle` 实例。`options`：`maxHistory`（默认 20，必须为非负整数，否则抛出 `RangeError`）、`getPageId`（默认 `defaultGetPageId`）、`now`、`warn` |
| `onPageLoad(page, extra?)` | 页面 `onLoad` 接线，生成页面实例记录 |
| `onPageShow(page, extra?)` | 页面 `onShow` 接线，返回本次页面显示事件；`page` 不是对象时打印警告并返回 `undefined` |
| `onPageHide(page, extra?)` | 页面 `onHide` 接线 |
| `onPageUnload(page)` | 页面 `onUnload` 接线，释放页面记录 |
| `getPageState(page)` | 页面实例的生命周期状态；未接线时返回 `undefined` |
| `onAppShow()` | App `onShow` 接线（当前不参与判断，见下方说明） |
| `onAppHide()` | App `onHide` 接线 |
| `reset()` | 开启新会话，清空历史与当前事件 |
| `getCurrent()` | 当前页面显示事件 |
| `getHistory()` | 历史访问事件列表 |
| `snapshot()` | `{sessionId, current, history}` |
| `defaultGetPageId(page)` | 内置页面 ID 读取：优先 `getPageId()`，其次 `$id`，都没有时返回 `undefined` |
| `createPageLifecycleHook(lifecycle, {getExtra?})` | 返回 Page decoration，接入页面 `onLoad` / `onShow` / `onHide` / `onUnload` |
| `createAppLifecycleHook(lifecycle)` | 返回 App decoration，接入 App `onShow` / `onHide` |

页面显示事件结构：

```ts
interface PageDisplayEvent {
    sequence: number;
    timestamp: number;
    page: {pid: string | number; route?: string; extra?: Record<string, unknown>};
    reason: 'enter' | 'return' | 'resume' | 'unknown';
    from?: {pid: string | number; route?: string; extra?: Record<string, unknown>};
}
```

读取方法返回的都是副本，浅层修改返回值不影响库内记录；`extra` 为浅拷贝，嵌套对象仍共享引用。

App 接入 `onShow` / `onHide`，页面另接入 `onLoad` / `onUnload` 以跟踪生命周期状态。应用恢复的判断依据是 `onAppHide()`：它与页面 `onShow` 之间隔着整个后台期，不受各平台 App `onShow` 与页面 `onShow` 先后顺序的影响；`onAppShow()` 当前不执行任何操作，保留接线以便后续扩展。

## 6. 已知边界

- 热启动时从外部入口进入（如点击分享卡片）不会自动开启新会话；新页面记为 `enter`，但不推测来源。
- `wx.chooseImage` 等打开原生界面的 API 会触发页面 hide / show：若平台同时触发 App `onHide`，记为 `resume`；否则记为 `return`（无来源）。
- 判断规则依据微信文档中的生命周期顺序设计，微信、支付宝、抖音均尚未在真机上验证。

## 7. License

MIT
