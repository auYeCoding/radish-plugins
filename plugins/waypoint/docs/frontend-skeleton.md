# frontend-skeleton

[English](frontend-skeleton.en.md) | 简体中文

[返回 WayPoint](../README.md)

为刚用官方脚手架建好的前端项目搭工程骨架: 探测项目结构, 定工程选型, 建目录与模块边界, 铺设计 token 的结构与主题机制, 多语言与无障碍基线, 装上 lint 约束与项目规则文件, 最后把视觉设计交给设计技能. 骨架立好之后再写业务页面, 页面越写越多也不会风格散乱, 组件重复.

本技能不做视觉决定 (配色, 字体, 风格), 也不写任何业务页面.

## 适用场景

- 刚用 `npm create vite`, `npm create nuxt`, `create-next-app` 或 `electron-vite` 建好项目, 还没有写业务页面.
- 支持的框架: React (Vite 单页应用, Electron 渲染进程, Next.js), Vue (Vite 单页应用, Electron 渲染进程), Nuxt.

以下情况不会继续: 空目录 (请先用官方脚手架建项目), 其它框架 (Angular, Svelte, Solid 等), 已有成型业务前端的项目, 纯后端项目, 只想改主题色或某个样式.

## 触发方式

只能用斜杠命令显式调用: `/waypoint:frontend-skeleton [项目背景或用途]`.

项目背景是可选的, 例如 `/waypoint:frontend-skeleton 安全笔记, 保存账号密码与银行卡`. 它只用来提炼一句设计简述交给设计阶段, 不会据此实现功能.

## 使用流程

1. **前置检查与探测.** 判断框架, 前端根, 路径别名, 前端不许引用的目录 (如 Electron 的 `src/main`, `src/preload`), 已有的 lint 配置, 样式方案, UI 库与多语言.
2. **选型.** 按惯例给出默认值: Tailwind CSS, 源码型 UI 库 (shadcn/ui 或 shadcn-vue), 框架对应的多语言库, CSS 变量主题. 只在真正的分叉上提问, 不问业务, 不问视觉.
3. **确认点 1.** 一次给你看探测结论, 选型, 目录规划, 要安装的依赖与要运行的命令, 以及待设计事项清单. 确认后写入清单 `.claude/frontend-skeleton.json`.
4. **集成.** 每个库都先查当前版本的官方文档再配置. 建目录, 铺 token 与主题, 铺多语言, 装 UI 库与少量基础组件, 补齐缺少的 lint 与类型检查命令.
5. **装约束.** 生成 lint 规则, 写入项目规则文件 `.claude/rules/frontend.md`, 运行 lint 修好骨架代码.
6. **确认点 2: 工程验收.** lint, 类型检查与构建全部通过后, 临时挂一个展示页, 请你在运行中的应用里看主题切换, 语言切换, 组件渲染与键盘焦点.
7. **清理.** 删除临时展示页, 保留其余全部成果.
8. **交给设计阶段.** 问你是否现在进入设计阶段, 然后把待设计事项交给设计技能. 设计系统完成即骨架完成, 不会接着写业务页面.

中途中断时, 再次调用会按清单中记录的进度继续.

## 每个框架用什么

| 环节       | React                         | Vue                                 | Nuxt                              |
| ---------- | ----------------------------- | ----------------------------------- | --------------------------------- |
| UI 库      | shadcn/ui (Radix UI)          | shadcn-vue (Reka UI)                | shadcn-vue, 经 `shadcn-nuxt` 接入 |
| 多语言     | react-i18next + `i18next-icu` | vue-i18n                            | `@nuxtjs/i18n`                    |
| 无障碍检查 | `eslint-plugin-jsx-a11y`      | `eslint-plugin-vuejs-accessibility` | 同 Vue                            |

完整对照见 [frameworks.md](../skills/frontend-skeleton/references/frameworks.md). 项目已有的样式方案, UI 库或多语言库会沿用, 不重复引入.

## 项目中会出现什么

| 位置                             | 内容                                                                             | 是否入库 |
| -------------------------------- | -------------------------------------------------------------------------------- | -------- |
| 前端根下的目录                   | `app`, `features`, `components` (含 `components/ui`), `lib`, `styles`, `locales` | 入库     |
| `<前端根>/styles/`               | token 的原始值, 语义, 组件三层文件与主题入口, 先用中性占位值                     | 入库     |
| ESLint (与 Stylelint) 配置       | 追加的约束规则, 只作用于前端根                                                   | 入库     |
| `.claude/frontend-skeleton.json` | 清单: 确认过的结构, 选型与进度                                                   | 入库     |
| `.claude/rules/frontend.md`      | 项目规则, Claude 读写前端文件时自动加载                                          | 入库     |

不会修改 `CLAUDE.md`, 也不会向项目复制脚本或修改 `.claude/settings.json`.

## 约束

**由 lint 检查 (所有人都受约束, CI 中也生效):**

- 样式只用 token: 不写颜色字面量, 不引用原始值层的变量, Tailwind 中不写带颜色或长度字面量的任意值 (如 `bg-[#fff]`), 页面与功能组件不写 `dark:` 前缀. Tailwind 的默认色板已去掉.
- 页面层不写原生的 `button`, `input`, `select`, `textarea`, `a`, 一律用 `components/` 中的组件.
- `components/ui` 中放的是 UI 库生成的源码, 不受以上两条检查, 保持原样, 拉取新组件与升级时不用改.
- 依赖单向: `app` 可以引用功能模块与共享层, 功能模块之间不互相引用, 共享层不引用功能模块; 前端代码不引用不许引用的目录.
- 无障碍插件的推荐规则.

**由规则文件提醒 (lint 检查不了):** 先复用库与已有组件, 不手写与库等价的复合控件, 同类界面出现第 2 次就抽成组件, 组件先于页面, 文案走多语言.

**插件的 hook:** 项目中有清单后, 每次 Claude 改动前端根中的文件, 插件都会用项目自己安装的 ESLint (样式文件再加 Stylelint) 检查该文件, 不通过时要求 Claude 先修好. 没有清单的项目中 hook 立即结束, 不做任何事.

## 主题机制

沿用 UI 库的写法: 语义 token 沿用库的变量名 (如 `--background`, `--primary`), 亮色写在 `:root`, 暗色写在 `.dark`, `<html>` 上有 `dark` 类时生效. 可以在亮, 暗, 跟随系统之间切换, 默认跟随系统; 切换交给各框架成熟的库 (Next 用 `next-themes`, Vue 用 VueUse 的 `useColorMode`, Nuxt 用 `@nuxtjs/color-mode`), 由它们保存选择并避免首屏闪烁.

## 设计阶段交给谁

按顺序用第一个可用的:

1. `ui-ux-pro-max` 插件 (`brand` 定调, `design-system` 填 token 值).
2. Agent 自带的前端设计技能, 例如 Claude 官方的 `frontend-design`.
3. 都没有时, 把待设计事项清单交给你.

## 常见问题

**为什么调用后说不支持我的项目?**

本技能只用于脚手架期的 React, Vue 与 Nuxt 项目. 空目录请先用官方脚手架建项目; 已有业务页面的项目不适用.

**会帮我选颜色和字体吗?**

不会. token 先用中性占位值, 颜色, 字体与风格由设计阶段的技能决定.

**能只用一种语言吗?**

可以. 多语言默认铺好, 但只放一种语言的文案也没问题; 你明确不需要时可以在确认点 1 去掉.

**lint 报的问题我认为是误报怎么办?**

Claude 会向你说明并请你决定, 不会自行关闭规则.

**中途关掉了会话怎么办?**

重新调用 `/waypoint:frontend-skeleton`, 它会按清单中记录的进度继续.

## 已知限制

- 依赖边界只能检查显式的 import. Nuxt 自动导入的组件与组合式函数没有 import 语句, 检查不到; `features/` 中的代码需要显式导入, 功能模块之间的越界仍能检查.
- 经变量传入的类名与样式, lint 检查不到.
- "出现 2 次即抽象", "不手写等价控件" 等规则只靠规则文件提醒, 不是确定性检查.
- 只按 ESLint flat config 生成规则; 仍用旧式 `.eslintrc` 的项目需要先迁移. 用 oxlint 的项目 (新版 `create-vite` 模板默认如此) 保留 oxlint, 另加一份只含约束规则的 ESLint 配置, `lint` 脚本先跑 oxlint 再跑 ESLint.
- 插件的 hook 在装了插件的所有项目中触发, 每次写入类工具调用多启动一次 Node.js; 没有清单的项目中立即结束.
- 插件的 hook 以会话的项目根寻找 ESLint 与配置. monorepo 中前端是子目录里的一个包时, 请在那个包的目录中启动会话.
- 参考文件在插件目录中, 不在项目里: 默认权限模式下, 第一次读取时会请你确认. 无头模式 (`claude -p`) 无法确认, 需要用 `--add-dir` 加上插件的技能目录.
- 调用过 `project-navigator` 的会话只能写 `.navigator/`, 请另开一个会话调用本技能.
