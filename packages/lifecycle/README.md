# @mini-dev/lifecycle

请先阅读仓库根目录 [`README.md`](../../README.md) 了解项目，再阅读 [`AGENTS.md`](../../AGENTS.md) 中的概念与已确认行为。

## API

```js
const {createLifecycle} = require('@mini-dev/lifecycle');
const lifecycle = createLifecycle({maxHistory: 20});

// 页面
Page({
    onShow() { lifecycle.onPageShow(this, {name: 'home'}); },
    onHide() { lifecycle.onPageHide(this); }
});

// App
App({
    onHide() { lifecycle.onAppHide(); }
});
```

- `createLifecycle({maxHistory, now, warn})`：创建独立的生命周期上下文，返回 `Lifecycle` 实例。
- `onPageShow(page, extra?)` / `onPageHide(page, extra?)`：页面生命周期接线。`page` 为页面实例；`extra` 为可选的业务附加信息，绑定到页面实例，事件中保存其浅拷贝。`onPageShow` 返回本次页面显示事件。
- `onAppHide()`：App 进入后台，用于识别应用恢复。
- `reset()`：开启新会话并清空历史。`reLaunch` 不会触发 `App.onLaunch`，需由宿主在 `reLaunch` 前调用；未调用时历史照常保留。
- `getCurrent()`、`getHistory()`、`snapshot()`：读取事件快照。
- `createPageLifecycleHook(lifecycle, {getExtra})` / `createAppLifecycleHook(lifecycle)`：返回可由宿主通过 `_Page.use(...)` / `_App.use(...)` 装配到 `@mini-dev/hook` 的 decoration。

页面实例 ID（`pid`）与路由（`route`）由库从页面实例获得，宿主无需提供；库不拦截导航 API，也不需要导航前通知。
