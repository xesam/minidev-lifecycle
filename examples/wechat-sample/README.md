# 微信示例

本示例默认使用显式生命周期接线：

- 页面在 `onShow` / `onHide` 中调用 `lifecycle.onPageShow(this, extra)` / `lifecycle.onPageHide(this)`，`extra` 为可选的业务附加信息（示例用 `{name}`）。
- 应用在 `onHide` 中调用 `lifecycle.onAppHide()`。
- 导航直接调用 `wx.navigateTo` / `wx.navigateBack`，无需额外通知本库。
- `reLaunch` 前调用 `lifecycle.reset()` 开启新会话；不调用时历史照常保留。

## Hook 接线

库包导出 `createPageLifecycleHook(lifecycle, {getExtra})` 与 `createAppLifecycleHook(lifecycle)`，由宿主装配到 `@mini-dev/hook`：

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

`app/hook-setup.js` 即上述装配。它必须在 `App()` 调用之前执行：取消 `app.js` 顶部的注释即可启用。启用后应删除页面与 App 中的显式接线调用，否则同一次生命周期会被记录两次。

## 运行

先在仓库根目录运行 `pnpm install` 与 `pnpm build`，再在微信开发者工具中打开本目录。依赖 `@mini-dev/lifecycle` 使用本地 `file:` 包；如未自动构建 npm，请在开发者工具执行“工具 → 构建 npm”。
