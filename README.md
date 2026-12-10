# minidev-lifecycle

[![license](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
![platform: 小程序](https://img.shields.io/badge/platform-微信%20/%20支付宝%20/%20抖音-07c160.svg)
![monorepo](https://img.shields.io/badge/monorepo-pnpm-f69220.svg)

> `@mini-dev` 小程序开发工具箱的一员。这是一个 **pnpm monorepo**，产出一个独立发布的 npm 包，为原生小程序（微信 / 支付宝 / 抖音）提供**页面生命周期上下文增强**：识别页面显示原因、维护会话内访问历史、查询页面实例生命周期状态。
>
> 本文是**仓库级导览**：讲清本库在工具箱中的定位、为什么不拆包、架构不变量、怎么开发。安装、API 与判断规则细节，见库包 README（[第 9 节](#9-深入阅读)）。

## 目录

1. [这是什么](#1-这是什么)
2. [在 @mini-dev 工具箱中的定位](#2-在-mini-dev-工具箱中的定位)
3. [它解决什么问题](#3-它解决什么问题)
4. [包结构与协作](#4-包结构与协作)
   - [4.1 单个包](#41-单个包)
   - [4.2 为什么是单包](#42-为什么是单包)
   - [4.3 与宿主的协作](#43-与宿主的协作)
5. [架构立身之本：纯观测，不接管](#5-架构立身之本纯观测不接管)
6. [我该用哪种接入方式](#6-我该用哪种接入方式)
7. [开发](#7-开发)
   - [7.1 环境与命令](#71-环境与命令)
   - [7.2 构建发布约定](#72-构建发布约定)
8. [示例项目](#8-示例项目)
9. [深入阅读](#9-深入阅读)

## 1. 这是什么

原生小程序的页面 `onShow` 在多种场景下触发：首次打开页面、从上层页面返回、小程序从后台恢复，三者回调签名完全相同，业务无法区分用户是「新来到页面」还是「回到页面」。本仓库把「为页面显示标注上下文」这件事做成一个各司其职的包：

| 目录 | 包名 | 一句话职责 |
| --- | --- | --- |
| `packages/lifecycle` | `@mini-dev/lifecycle` | **核心且唯一的库包**：识别显示原因（`enter` / `return` / `resume` / `unknown`），维护会话内有界的访问历史，提供页面实例状态查询。零运行时依赖，不引用 `wx` / `my` / `tt` |

`examples/wechat-sample/` 是微信原生小程序示例，并列演示显式接线与 `@mini-dev/hook` 装配两种接入方式。

本库在工具箱里只认领「页面生命周期上下文」这一件事——它**不做**路由、导航拦截、跨页事件分发、多环境配置，那些各有专库。为什么这样切分、遵循哪些共享约定，见下一节。

## 2. 在 @mini-dev 工具箱中的定位

本库是 [`@mini-dev`](https://github.com/xesam/minidev) 小程序开发工具箱的一员。这套工具箱服务「坚持用原生小程序开发、不上 Taro / uni-app 的团队」，遵循「每个库只解决一件事、增强不归一、不接管生命周期」的共享取向（详见[工具箱总览](https://github.com/xesam/minidev)）。本库只认领其中「页面生命周期上下文」这一件。

与其他成员的关系：`@mini-dev/hook` 是本库唯一的可选协作方——`createPageLifecycleHook` / `createAppLifecycleHook` 返回符合其 decoration 协议的装配函数，由使用方持有并装配，本库**运行时不依赖它**；与 `router` / `unipath`（怎么导航）、`event`（跨页事件分发）、`condition`（前置条件编排）等成员**无依赖关系**，各自独立。

## 3. 它解决什么问题

业务常在 `onShow` 里决定「是否弹广告、是否刷新、是否恢复状态」，但裸的 `onShow` 不携带原因。本库为每次页面显示标注原因——这是它区别于裸生命周期回调的唯一卖点：

```mermaid
flowchart TD
    S["页面 onShow"] --> A{该实例<br/>首次显示?}
    A -- 是 --> E["enter 新来到页面"]
    A -- 否 --> B{App 进过后台<br/>且仍是同一页面?}
    B -- 是 --> R["resume 应用恢复"]
    B -- 否 --> C{此前触发过<br/>onHide?}
    C -- 是 --> RT["return 回到页面"]
    C -- 否 --> U["unknown 未知"]
```

- `enter` / `return` 计入有界历史，`resume` / `unknown` 不计入；历史描述实际访问，不等同于当前页面栈（被 `redirectTo` 替换的页面，事件仍保留）。
- 无法可靠判断时输出 `unknown`，**不推测**原因与来源——宁可留白，不猜测。

完整的判断规则（含会话、卸载、`reset()` 等边界）见库包 README 的「概念」一节。

## 4. 包结构与协作

### 4.1 单个包

- **`@mini-dev/lifecycle`（核心且唯一的库包）** —— 提供 `createLifecycle` 工厂、页面与 App 的接线方法（`onPageLoad` / `onPageShow` / `onPageHide` / `onPageUnload` / `onAppShow` / `onAppHide`）、状态查询 `getPageState`、事件读取 `getCurrent` / `getHistory` / `snapshot`，外加两个 `@mini-dev/hook` decoration 工厂（`createPageLifecycleHook` / `createAppLifecycleHook`）。**零运行时依赖**，不引用 `wx` / `my` / `tt`，纯内存实现，天然跨端。构建产物为 tsdown 双 CJS + ESM，`miniprogram` 指向 `dist/cjs/index.js`（见[第 7 节](#7-开发)）。

仓库是 pnpm workspace，`examples/wechat-sample/` 经 `file:` 引用本地库包，见[第 8 节](#8-示例项目)。

### 4.2 为什么是单包

工具箱里的 `location` / `request` / `storage` 是 core + wx/my/tt 的平台拆包 monorepo，`event` 拆出了 event-hook 伴生包；本库两个方向都不拆，是有意为之：

- **不拆平台包** —— 平台拆包存在的原因是库运行时必须调用平台 API（`wx.request` / `wx.setStorage`…），只能由平台子包接触全局对象。本库不引用 `wx` / `my` / `tt`，API 只接收页面实例；唯一平台差异——页面 ID 的读取位置（微信、抖音为 `getPageId()` 方法，支付宝为 `$id` 属性）——收敛到 `getPageId` 一处配置，内置 `defaultGetPageId` 已覆盖三端，单包即可跨端。
- **不拆 hook 伴生包** —— `event` 拆 event-hook 是因为接线要 `peer` 依赖 `@mini-dev/hook` 且独立发布；本库的装配函数只是两个纯函数 decoration，不引入任何依赖、不单独发布，留在主包即可，拆出去徒增维护成本。

### 4.3 与宿主的协作

以「打开详情页再返回」为例，一次产生 `enter` 与 `return` 两次事件的接线协作：

```mermaid
sequenceDiagram
    participant Page as "页面实例<br/>（回调由宿主或 decoration 触发）"
    participant LC as @mini-dev/lifecycle

    Page->>LC: onLoad → onPageLoad(page, extra)
    Note over LC: 生成实例记录（loaded）
    Page->>LC: onShow → onPageShow(page)
    LC-->>Page: enter 事件（新来到页面）
    Page->>LC: onHide → onPageHide(page)（跳到上层页面）
    Page->>LC: onShow → onPageShow(page)（返回）
    LC-->>Page: return 事件（回到页面）
    Page->>LC: onUnload → onPageUnload(page)
    Note over LC: 释放实例记录，pid 移入已卸载集合
```

库对「这些回调由谁触发」一无所知——它只看见带页面实例的接线调用：宿主在页面 / App 回调里显式调用，或经 `@mini-dev/hook` decoration 装配（装配动作同样由宿主执行）。库**不 hook、不猴补丁、不改写**任何实例方法，也不保存页面对象引用——每次调用只留下 `{pid, route, extra}` 值快照。App 侧的 `onAppHide()` 用于设置后台标记，是 `resume` 判断的依据；`onAppShow()` 为接口对称保留，当前不执行操作。

## 5. 架构立身之本：纯观测，不接管

这是本仓库最重要的不变量，改任何代码前务必内化：

- 只在导航发生后观测：接入页面 `onLoad` / `onShow` / `onHide` / `onUnload` 与 App `onShow` / `onHide`；**不拦截导航 API，不提供导航前通知**。
- **不引用 `wx` / `my` / `tt`**，生产代码无 Node 全局（`types: []`）；API 只收页面实例，`pid` 经 `getPageId` 配置从实例读取，不由调用方传入。
- **不持有页面对象引用，不在页面对象上写属性**；事件只保存 `{pid, route, extra}` 值快照，页面实例以 `pid` 识别。
- 无法可靠判断时输出 `unknown`，**不推测**原因与来源。
- **不提供自有 `Page` / `App` 构造器包装**；`@mini-dev/hook` 集成是可选适配，本库运行零依赖。
- **必须接入 `onUnload`**：页面记录在卸载时释放；未接入时记录不会释放，存活记录超过 100 条会淘汰最早的并警告。

## 6. 我该用哪种接入方式

```mermaid
flowchart TD
    A[接入 @mini-dev/lifecycle] --> B{已用 @mini-dev/hook<br/>接管页面构造?}
    B -- "是（decoration 体系开箱即用）" --> C["装配 createAppLifecycleHook +<br/>createPageLifecycleHook 返回的 decoration<br/>（须在 App() 调用之前执行）"]
    B -- 否 --> D["页面与 App 回调中显式调用<br/>onPageLoad / onPageShow / onPageHide / onPageUnload<br/>与 onAppShow / onAppHide"]
    C --> E[两种方式二选一：同一实例混用会<br/>重复处理，重复的 onShow 产生<br/>unknown 事件并覆盖当前事件]
    D --> E
    E --> F{需要在 reLaunch 时<br/>开启新会话?}
    F -- 是 --> G["调用 reset() 后再 reLaunch"]
    F -- 否 --> H[历史照常保留，不视为错误]
```

两种方式的完整代码示例见库包 README 的「使用」一节。

## 7. 开发

### 7.1 环境与命令

使用 **pnpm**，在仓库根执行（工程脚本转发到库包）：

```bash
pnpm install
pnpm build        # tsdown → packages/lifecycle/dist/cjs + dist/esm
pnpm test         # 先构建，再 jest；测试读取 dist/cjs
pnpm typecheck    # tsc --noEmit
```

单个测试（需先构建）：`cd packages/lifecycle && npx jest -t "<测试名>"`。

### 7.2 构建发布约定

沿用容器根约定：

- tsdown 双 **CJS + ESM**，均 `.js` 后缀，各带 `.d.ts`；每个 pass 显式写 `target: 'es2015'`（tsdown 不读 tsconfig 的 `target`）。
- `miniprogram` 字段指向 CJS 入口（`dist/cjs/index.js`，须为完整文件路径——目录形式抖音工具不识别），供微信开发者工具「构建 npm」消费。
- 生产代码不得依赖 Node 全局（`types: []`），不得访问 `wx` / `my` / `tt` 全局对象。
- `examples/wechat-sample/miniprogram_npm/` 为开发者工具产物，不纳入版本控制；库包修改后需在开发者工具重新「构建 npm」。

## 8. 示例项目

`examples/wechat-sample/` 是可在微信开发者工具直接打开的示例，同一组 App 与页面并列接入两个独立的 `Lifecycle` 实例（配置相同，`maxHistory: 10`）：

| 实例 | 接线方式 | 演示点 |
| --- | --- | --- |
| `manualLifecycle` | 显式接线 | 页面与 App 回调中手动调用 `onPageLoad` / `onPageShow` / `onPageHide` / `onPageUnload` 与 `onAppShow` / `onAppHide` |
| `hookedLifecycle` | `@mini-dev/hook` 装配 | 经 `create(App)` / `create(Page)` 包装构造器装配 `createAppLifecycleHook` / `createPageLifecycleHook` |

- `pages/index` 并列展示两个实例的当前显示事件、历史时间线与页面实例状态面板，顶部比较两者记录是否一致；`pages/detail` 可逐层打开，覆盖 `enter` / `return` / `resume` / `unknown` 各显示原因与 `reset()` + `reLaunch` 的触发方式。
- 打开前先在仓库根 `pnpm install` 与 `pnpm build`，再在本目录 `npm install`（经 `file:` 引用本地库包），最后在开发者工具执行「构建 npm」。

## 9. 深入阅读

- **[`packages/lifecycle/README.md`](./packages/lifecycle/README.md)** —— 库包：安装、两种接线方式、概念（显示原因 / 页面信息 / 生命周期状态 / 历史与容量）、完整 API、已知边界。
- **[`packages/lifecycle/AGENTS.md`](./packages/lifecycle/AGENTS.md)** —— 概念定义、判断规则、已确认场景（EARS）与实现约束，修改库行为前必读。
- **[`examples/wechat-sample/README.md`](./examples/wechat-sample/README.md)** —— 示例结构、各显示原因的触发操作、在业务项目中的接线建议。
- **[`AGENTS.md`](./AGENTS.md)** —— 仓库工程级约定（命令、构建、文档）。
