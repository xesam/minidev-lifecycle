# AGENTS.md

本文件为 AI 编码代理提供本仓库的工程级约定。库的概念、判断规则与已确认场景见 [`packages/lifecycle/AGENTS.md`](./packages/lifecycle/AGENTS.md)，修改库行为前必须先阅读该文件。

## 仓库结构

pnpm workspace，同仓维护可发布库包与可运行的小程序示例：

```text
minidev-lifecycle/
├── packages/
│   └── lifecycle/       # @mini-dev/lifecycle 库包（README 随 npm 发布；AGENTS.md 为开发说明）
├── examples/
│   └── wechat-sample/   # 微信原生小程序示例（独立 npm 依赖，通过 file: 引用库包）
└── package.json         # 工程级脚本，转发到库包
```

## 命令

在仓库根目录执行，使用 pnpm，不使用 npm：

```bash
pnpm install
pnpm build        # tsdown → packages/lifecycle/dist/cjs + dist/esm
pnpm test         # 先构建，再 jest；测试读取 dist/cjs
pnpm typecheck
```

单个测试：`cd packages/lifecycle && npx jest -t "<测试名>"`（需先构建）。

## 构建与打包约束

- tsdown 输出 CommonJS 与 ESM 两份产物，扩展名均为 `.js`，各自带 `.d.ts`；每个 pass 必须显式写 `target: 'es2015'`。
- `miniprogram` 字段指向 `dist/cjs/index.js`（完整文件路径，目录形式抖音工具不识别），供小程序开发者工具「构建 npm」使用。
- 生产代码不得依赖 Node 全局对象（tsconfig 中 `types: []`），也不得访问 `wx` / `my` / `tt` 全局对象。
- `examples/wechat-sample/miniprogram_npm/` 为开发者工具生成的产物，不纳入版本控制；库包修改后需在开发者工具中重新「构建 npm」。

## 文档约定

- 文档、注释使用中文；代码风格为 4 空格缩进、单引号、分号。
- 根 `README.md` 是仓库级导览：定位、单包决策、架构不变量、开发与示例，细节（安装、API、判断规则）下沉到分包文档，导览只在概览层提及并链接。库的使用说明写在 `packages/lifecycle/README.md`；概念、场景、待讨论问题写在 `packages/lifecycle/AGENTS.md`。
