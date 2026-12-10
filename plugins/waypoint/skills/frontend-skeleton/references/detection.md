# 探测结构

目的: 弄清项目前端的真实结构, 得出一份可以确认的探测结论, 之后写入清单, 所有产出与约束都从它派生. 探测只得出候选, 由用户在确认点 1 确认, 不静默假设.

## 前置检查

按顺序判断, 任一项不满足就说明原因并停止:

1. **不是空目录.** 没有 `package.json` 时拒绝, 提示用户先用官方脚手架建好项目, 例如 `npm create vite@latest`, `npm create nuxt@latest`, `npx create-next-app@latest`, `npm create @quick-start/electron@latest`. 本技能不代为创建项目.
2. **框架受支持.** 按下方 "判定框架" 得出的框架与形态要在 [frameworks.md](frameworks.md) 的支持范围内.
3. **处于脚手架期.** 前端根中已有成型的业务页面与组件 (不只是脚手架生成的示例) 时, 本技能不适用: 那是加页面或重构.

项目中已有 `.claude/frontend-skeleton.json` 时不重新探测, 见 SKILL.md 的 "续做".

## 判定框架

依赖与配置文件是最强的信号, 按证据判定, 不猜:

- `electron` 或 `electron-vite` 依赖, 有 `src/main`, `src/preload`, `src/renderer`: Electron, 渲染进程的框架看 `react` 或 `vue` 依赖.
- `next` 依赖, 有 `next.config.*`: Next.js.
- `nuxt` 依赖, 有 `nuxt.config.*`: Nuxt; 有 `app/` 目录为 Nuxt 4 结构.
- `vite` 依赖, 根目录有 `index.html`, 入口为 `src/main.*`: Vite 单页应用, 框架看 `react` 或 `vue` 依赖.

信号互相矛盾或都不符合时, 把看到的信号列给用户问清, 不要猜.

## 要探测的内容

1. **前端根:** 写页面, 组件与样式的根目录. 从框架入口文件 (如 `main.tsx`, `App.vue`, `app/layout.tsx`, `app/app.vue`) 所在目录反推, 典型值见 frameworks.md. 结论连同依据 (哪个入口文件) 一起报给用户.
2. **路径别名:** 复用项目已有的别名, 不新造. 来源: `vite.config.*` 或 `electron.vite.config.*` 的 `resolve.alias`, `tsconfig*.json` 的 `compilerOptions.paths`, Nuxt 自带的 `~` 与 `@`. 别名常在两处配置 (例如 Electron 的 vite 配置与 `tsconfig.web.json`), 之后增改要两处同步.
3. **不许前端引用的目录:** 按 frameworks.md 的 "不许前端引用" 一行, 再加上项目中的打包与脚本目录.
4. **既有约定:**
   - lint 与格式化: `eslint.config.*` (flat config) 还是旧式 `.eslintrc*`, `.prettierrc*`, `.stylelintrc*`, `.editorconfig`. 旧式 `.eslintrc` 先告诉用户: 本技能只按 flat config 生成规则, 请用户决定是否先迁移. 项目用 oxlint (`.oxlintrc.json`, 新版 `create-vite` 模板默认如此) 时沿用它, 约束规则另用 ESLint 承载, 做法见 enforcement.md 的 "项目用 oxlint 时".
   - TypeScript: `tsconfig*.json` 的拆分结构 (Electron 常拆为 node 与 web 两份) 与严格程度.
   - 已有的 `CLAUDE.md` 与 `.claude/rules/`: 生成的规则文件不能与它们冲突.
5. **样式, UI 库, 多语言与主题的现状:** 有没有 Tailwind (`tailwindcss` 依赖, CSS 中的 `@import "tailwindcss"` 或旧版 `tailwind.config.*`), CSS Modules 或其它样式方案; 有没有 Radix, Reka UI, shadcn (看 `components.json`), MUI, Element Plus 等; 有没有多语言库; 有没有现成的 CSS 变量与暗色实现. 已有的沿用, 不重复引入.
6. **包管理器与命令:** 按锁文件判定 (`pnpm-lock.yaml`, `yarn.lock`, `package-lock.json`, `bun.lock` 或 `bun.lockb`). 从 `package.json` 的 `scripts` 中找开发, lint, 类型检查与构建命令; 缺少的按 frameworks.md 补上建议.

## 输出

探测结论与选型一起在确认点 1 给用户 (见 SKILL.md), 探测部分的格式例如:

```text
探测结论:
- 形态: Electron + electron-vite, 渲染进程为 React 19 + TypeScript
- 前端根: src/renderer/src (依据: 渲染进程入口 main.tsx 在此)
- 别名: @renderer -> src/renderer/src (来自 electron.vite.config.ts 与 tsconfig.web.json)
- 不许前端引用: src/main, src/preload
- 既有: ESLint flat config, Prettier; 没有 Tailwind, UI 库, 多语言与 token
- 包管理器: npm; 命令: dev, build 已有, 缺 lint 与 typecheck
```
