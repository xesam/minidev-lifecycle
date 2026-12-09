# 微信示例

演示 `@mini-dev/lifecycle` 在微信原生小程序中的两种接线方式。API 与概念说明见 [`packages/lifecycle/README.md`](../../packages/lifecycle/README.md)。

## 1. 运行

1. 在仓库根目录执行 `pnpm install` 与 `pnpm build`。
2. 在本目录执行 `npm install`（依赖 `@mini-dev/lifecycle` 通过 `file:` 引用本地库包）。
3. 用微信开发者工具打开本目录，执行「工具 → 构建 npm」。库包修改后需重新构建 npm。

## 2. 显式接线（默认）

| 文件 | 接线内容 |
|---|---|
| `lifecycle.js` | 创建共享的 `Lifecycle` 实例（`maxHistory: 5`） |
| `app.js` | App `onHide` 调用 `lifecycle.onAppHide()` |
| `pages/index/index.js` | `onShow` / `onHide` 接线；「重新开始会话」按钮在 `wx.reLaunch` 前调用 `lifecycle.reset()` |
| `pages/detail/index.js` | `onShow` / `onHide` 接线；返回按钮直接调用 `wx.navigateBack()` |

页面通过 Page 选项中的 `lifecycleExtra: {name}` 提供 `extra`。首页展示当前显示原因、来源页面与历史访问记录。

## 3. Hook 装配（可选）

`app/hook-setup.js` 通过 `@mini-dev/hook` 装配 `createAppLifecycleHook` 与 `createPageLifecycleHook`，并 mount 到全局 `App` / `Page`。启用方式：

1. 取消 `app.js` 顶部 `require('./app/hook-setup')(lifecycle);` 的注释（必须在 `App()` 调用之前执行）。
2. 删除 `app.js` 与各页面中的显式接线调用，否则同一次生命周期会被记录两次。
