# 微信示例

本示例使用显式生命周期接线：页面在 `onShow` / `onHide` 中调用 `lifecycle.onPageShow(this)` / `lifecycle.onPageHide(this)`；应用在 `onShow` / `onHide` 中调用 `lifecycle.onAppShow()` / `lifecycle.onAppHide()`。页面信息提取器从页面实例读取 `pid`、`route`、`name`。导航前使用 `lifecycle.navigate(kind, from, to)` 提供一次性来源提示；`reLaunch` 前调用 `startSession()` 清空历史。

Hook 接线函数由库包导出 `createPageLifecycleHook(lifecycle, options)`，宿主通过 `MiniHook._Page.use(createPageLifecycleHook(...))` 手动装配。它只接入页面 `onShow` / `onHide`；应用前后台仍由宿主调用 `onAppShow()` / `onAppHide()`。可复制的装配形式：

```js
const MiniHook = require('@mini-dev/hook');
const {createPageLifecycleHook} = require('@mini-dev/lifecycle');

MiniHook._Page.use(createPageLifecycleHook(lifecycle, {
    getPageInfo(page) {
        return {pid: page.__lifecyclePid, route: page.route, name: page.__lifecycleName};
    }
}));
```

示例项目默认运行显式接线路径。`app/hook-setup.js` 展示可选 Hook decoration 的宿主装配方式；在 `app.js` 的 `onLaunch` 中启用 `require('./app/hook-page')(lifecycle)` 后，宿主会把 Hook Page mount 到全局 `Page`，页面模块注册时即经过 Hook 接线。

先在仓库根目录运行 `pnpm install` 与 `pnpm build`，再在微信开发者工具中打开本目录。依赖 `@mini-dev/lifecycle` 使用本地 `file:` 包；如未自动构建 npm，请在开发者工具执行“工具 → 构建 npm”。
