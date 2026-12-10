# 框架对照表

本技能支持的框架, 以及每个框架在各环节用什么. 其它参考文件只写与框架无关的做法, 遇到框架相关的选择一律查本表; 表中的库名与规则名在落地前仍要用 Context7 核对当前版本的写法 (见 SKILL.md 的 "先查文档").

## 支持范围

| 框架  | 运行形态                                  | 典型前端根                                              |
| ----- | ----------------------------------------- | ------------------------------------------------------- |
| React | Vite 单页应用                             | `src`                                                   |
| React | Electron 渲染进程 (`electron-vite`)       | `src/renderer/src`                                      |
| React | Next.js (App Router 或 Pages Router)      | `src` (有 `src/app` 或 `src/pages` 时), 否则项目根      |
| Vue   | Vite 单页应用                             | `src`                                                   |
| Vue   | Electron 渲染进程 (`electron-vite`)       | `src/renderer/src`                                      |
| Nuxt  | Nuxt 4 (`app/` 目录结构), Nuxt 3 兼容结构 | Nuxt 4 为 `app`; 没有 `app/` 目录的 Nuxt 3 项目为项目根 |

不在表中的框架与形态 (Angular, Svelte 与 SvelteKit, Solid, Create React App, Remix 与 React Router 框架模式等) 不支持: 说明原因后停止. Create React App 已停止维护, 建议先迁移到 Vite.

## 各环节的选择

| 环节            | React                                                                                                       | Vue                                                                                      | Nuxt                                                                |
| --------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| UI 库 (源码型)  | shadcn/ui                                                                                                   | shadcn-vue                                                                               | shadcn-vue, 经 `shadcn-nuxt` 模块接入                               |
| 无样式基础库    | Radix UI                                                                                                    | Reka UI                                                                                  | Reka UI                                                             |
| 多语言          | react-i18next + `i18next-icu` (ICU 消息格式)                                                                | vue-i18n                                                                                 | `@nuxtjs/i18n` (基于 vue-i18n)                                      |
| 文案目录        | `<前端根>/locales`                                                                                          | `<前端根>/locales`                                                                       | 项目根的 `i18n/locales` (模块默认位置, 不在前端根下)                |
| 路由            | 多视图用 react-router; Next 用文件路由                                                                      | 多视图用 vue-router                                                                      | 文件路由 (`pages/`)                                                 |
| 链接组件        | react-router 的 `Link`; Next 的 `next/link`                                                                 | `RouterLink`                                                                             | `NuxtLink`                                                          |
| 少量全局状态    | React Context + hooks                                                                                       | `provide`/`inject` 或模块级组合式函数                                                    | `useState`                                                          |
| 主题切换        | Next 用 `next-themes` (`attribute="class"`); Vite 与 Electron 用 shadcn/ui 文档中的 Vite 主题 provider 写法 | VueUse 的 `useColorMode`                                                                 | `@nuxtjs/color-mode` (`classSuffix: ""`)                            |
| 无障碍 lint     | `eslint-plugin-jsx-a11y`                                                                                    | `eslint-plugin-vuejs-accessibility`                                                      | `eslint-plugin-vuejs-accessibility`                                 |
| 禁用原生元素    | `react/forbid-elements` (`eslint-plugin-react`)                                                             | `vue/no-restricted-html-elements`                                                        | `vue/no-restricted-html-elements`                                   |
| 依赖边界        | `eslint-plugin-boundaries`                                                                                  | 同左                                                                                     | 同左, 只能检查显式的 import (见下方 "Nuxt 的自动导入")              |
| 字面量检查      | `no-restricted-syntax`, 作用于 JSX 的 `className` 与 `style`                                                | `vue/no-restricted-class` 与 `vue/no-restricted-syntax`, 作用于模板的 `class` 与 `style` | 同 Vue                                                              |
| ESLint 配置入口 | 项目的 `eslint.config.*` (flat config)                                                                      | 同左                                                                                     | `@nuxt/eslint` 生成的 `eslint.config.mjs`, 用 `withNuxt()` 追加规则 |
| 类型检查命令    | `tsc --noEmit` (或项目已有的 `typecheck` 脚本; Electron 按其拆分配置)                                       | `vue-tsc --noEmit` (或项目已有的脚本)                                                    | `nuxi typecheck`                                                    |
| 不许前端引用    | Electron: `src/main`, `src/preload`; Next: 只在服务端运行的模块                                             | Electron: `src/main`, `src/preload`                                                      | `server/` (Nitro 服务端)                                            |

## 框架相关的注意点

- **Electron:** 渲染进程只能经 preload 暴露的接口访问原生能力, 不直接引用 Electron 或 Node 模块. 路由用 hash 或 memory 模式, 因为页面从本地文件加载.
- **Next:** 默认是服务端组件; 用到状态, 事件与浏览器接口的组件要标 `"use client"`. 主题由 `next-themes` 在页面渲染前写好类名, 避免首屏闪烁.
- **Nuxt 的自动导入:** `components/`, `composables/`, `utils/` 中的内容不写 import 就能用, 依赖边界规则看不到这类引用, 只能检查显式的 import. 保留这一惯例, 不关闭自动导入. `features/` 不在自动导入的扫描范围内, 功能模块的组件与函数一律显式导入, 所以功能模块之间的越界仍能被检查. 这一点写进使用说明的已知限制.
- **Nuxt 的服务端渲染:** 主题与语言的初始值要在服务端与客户端一致: 主题交给 `@nuxtjs/color-mode`, 语言交给 `@nuxtjs/i18n` 的 cookie 设置, 避免首屏闪烁与水合不一致.
- **monorepo:** 插件的 hook 以会话的项目根为工作目录寻找 ESLint 与配置. 前端是子目录中的一个包时, 请在那个包的目录中启动会话; 否则在确认点 1 说明 hook 可能找不到工具.
