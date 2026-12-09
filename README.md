# minidev-lifecycle

面向原生小程序的页面生命周期增强工具。核心库 `@mini-dev/lifecycle` 识别页面显示原因（新来到页面、回到页面、应用恢复），并维护有界的历史访问事件。

## 1. 目录结构

| 路径 | 说明 | 文档 |
|---|---|---|
| `packages/lifecycle` | `@mini-dev/lifecycle` 库包 | [README](./packages/lifecycle/README.md) · [AGENTS.md](./packages/lifecycle/AGENTS.md) |
| `examples/wechat-sample` | 微信原生小程序示例，演示显式接线与 `@mini-dev/hook` 装配 | [README](./examples/wechat-sample/README.md) |

## 2. 开发命令

本仓库使用 pnpm workspace，在仓库根目录执行：

```bash
pnpm install
pnpm build       # 构建 @mini-dev/lifecycle（dist/cjs + dist/esm）
pnpm test        # 构建后运行 jest
pnpm typecheck   # tsc --noEmit
```

示例项目的运行方式见 [examples/wechat-sample/README.md](./examples/wechat-sample/README.md)。
