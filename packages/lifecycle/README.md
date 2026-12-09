# @mini-dev/lifecycle

小程序页面生命周期上下文增强：识别页面显示原因（新来到页面、回到页面、应用恢复），并维护有界的历史访问事件。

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
    onShow() {
        const event = lifecycle.onPageShow(this, {name: 'home'});
        if (event && event.reason === 'enter') {
            // 仅在新来到页面时执行，例如展示广告
        }
    },
    onHide() {
        lifecycle.onPageHide(this);
    }
});
```

### 3.2 通过 @mini-dev/hook 装配

本库提供符合 `@mini-dev/hook` decoration 接口的接入函数，由宿主自行装配，本库不依赖 `@mini-dev/hook` 运行。装配需在 `App()` 调用之前执行；启用后不要再在页面和 App 中显式接线，否则同一次生命周期会被记录两次。

```js
const MiniHook = require('@mini-dev/hook');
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
| `unknown` | 无法可靠判断，不推测原因与来源（同一实例未经 `onHide` 重复显示；`reset()` 之前的实例在新会话中再次显示） | 否 |

判断过程：

```mermaid
flowchart TD
    S[页面 onShow] --> A{首次见到<br/>该页面实例?}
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

- `pid`：页面实例 ID，由库生成。同一实例保持不变，同一路由的不同实例互不相同。
- `route`：从页面实例的 `route` 属性读取。
- `extra`：接线时传入的业务附加信息，绑定到页面实例；后续未传时沿用原值。事件中保存其浅拷贝。

库不持有页面对象，也不在页面对象上写入属性。

### 4.3 历史访问事件与会话

- 历史只记录 `enter` 与 `return`，按时间顺序排列。当前事件单独提供，不计入上限 `maxHistory`；超过上限时移除最早的事件，`maxHistory: 0` 时不保留历史。
- 历史描述实际访问，不等同于当前页面栈：被 `redirectTo` 替换的页面，其事件仍保留在历史中。
- 冷启动自然开启新会话；调用 `reset()` 开启新会话并清空历史。

## 5. API

| API | 说明 |
|---|---|
| `createLifecycle(options?)` | 创建 `Lifecycle` 实例。`options`：`maxHistory`（默认 20）、`now`、`warn` |
| `onPageShow(page, extra?)` | 页面 `onShow` 接线，返回本次页面显示事件；`page` 不是对象时打印警告并返回 `undefined` |
| `onPageHide(page, extra?)` | 页面 `onHide` 接线 |
| `onAppShow()` | App `onShow` 接线（当前不参与判断，见下方说明） |
| `onAppHide()` | App `onHide` 接线 |
| `reset()` | 开启新会话，清空历史与当前事件 |
| `getCurrent()` | 当前页面显示事件 |
| `getHistory()` | 历史访问事件列表 |
| `snapshot()` | `{sessionId, current, history}` |
| `createPageLifecycleHook(lifecycle, {getExtra?})` | 返回 Page decoration，接入页面 `onShow` / `onHide` |
| `createAppLifecycleHook(lifecycle)` | 返回 App decoration，接入 App `onShow` / `onHide` |

页面显示事件结构：

```ts
interface PageDisplayEvent {
    sequence: number;
    timestamp: number;
    page: {pid: number; route?: string; extra?: Record<string, unknown>};
    reason: 'enter' | 'return' | 'resume' | 'unknown';
    from?: {pid: number; route?: string; extra?: Record<string, unknown>};
}
```

读取方法返回的都是副本，修改返回值不影响库内记录。

App 与页面均接入 `onShow` / `onHide`，接口保持对称。应用恢复的判断依据是 `onAppHide()`：它与页面 `onShow` 之间隔着整个后台期，不受各平台 App `onShow` 与页面 `onShow` 先后顺序的影响；`onAppShow()` 当前不执行任何操作，保留接线以便后续扩展。

## 6. 已知边界

- 热启动时从外部入口进入（如点击分享卡片）不会自动开启新会话；新页面记为 `enter`，但不推测来源。
- `wx.chooseImage` 等打开原生界面的 API 会触发页面 hide / show：若平台同时触发 App `onHide`，记为 `resume`；否则记为 `return`（无来源）。
- 判断规则依据微信文档中的生命周期顺序设计，微信、支付宝、抖音均尚未在真机上验证。

## 7. License

MIT
