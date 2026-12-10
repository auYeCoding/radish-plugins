# 约束

目的: 把骨架的规则落成随项目结构变化的约束. 全部从清单 `.claude/frontend-skeleton.json` 派生, 不写死路径. 落地前用 Context7 查所用 lint 插件当前的 flat config 写法.

## 三个载体

| 载体                                 | 管什么                                   | 何时生效                                 | 谁受约束                      |
| ------------------------------------ | ---------------------------------------- | ---------------------------------------- | ----------------------------- |
| ESLint 与 Stylelint (项目配置)       | 能静态判定的硬约束, 规则只在这里定义一次 | 编辑器, `lint` 脚本, CI, 插件的 hook     | 所有人                        |
| 规则文件 `.claude/rules/frontend.md` | lint 判定不了的软约束, 以及硬约束的速览  | Claude 读写前端根中的文件时自动加载      | 项目中的 Claude 会话          |
| 插件的 hook                          | 改完前端文件后立即对该文件运行 lint      | 项目中有清单时自动生效, 不需要安装或接线 | 装了本插件的 Claude Code 会话 |

lint 守住底线; 规则文件让软约束在写代码的当下就在上下文中. 两者不能互相替代.

## ESLint 规则

融入项目已有的 flat config, 用 `files` 把作用范围限定在前端根 (Nuxt 用 `withNuxt()` 追加). 具体的插件与规则名见 [frameworks.md](frameworks.md):

- **页面层禁用原生交互元素:** 禁 `button`, `input`, `select`, `textarea`, `a`, 报错信息指向 `components/` 中的对应组件 (`a` 指向框架的链接组件). `components/ui` 不受限制, 封装层需要这些元素.
- **不引用原始值, 不写颜色与长度字面量:** 在 `class` 与 `style` 中拦截:
  - 原始值变量: 以清单中 `tokenLayers.primitivePrefix` 开头的 `var(--...)`.
  - 颜色字面量: 十六进制色值与 `rgb()`, `hsl()`, `oklch()` 等颜色函数.
  - Tailwind 中带颜色或长度字面量的任意值 (例如 `bg-[#fff]`, `p-[13px]`, `bg-[var(--palette-blue-500)]`). 不拦截不含字面量的任意值 (例如 `grid-cols-[1fr_auto]`).

  - 暗色专用的写法: Tailwind 的 `dark:` 前缀 (语义 token 已经随主题变化).

  Tailwind 的默认色板已在主题中去掉 (见 design-tokens.md), `bg-blue-500` 这类类名不会生成样式.

- **`components/ui` 的豁免:** 这里放的是 UI 库生成的源码, 本身就含有 `ring-[3px]`, `dark:`, `text-white` 一类写法. 上面两条规则都不作用于 `components/ui`, 库的源码保持原样, 以后拉取新组件或升级时不用逐个改. 项目基于库组件拼出的组件放在 `components/` 的其它位置, 照常受约束; 在 `components/ui` 中自写的少量基础组件不受这两条检查, 由规则文件要求只用语义 token.

- **依赖边界:** 用 `eslint-plugin-boundaries` 按清单的 `zones` 定义元素类型 (`app`, `feature`, `shared`), 功能模块用捕获的目录名区分:
  - `app` 可以引用 `feature` 与 `shared`; `feature` 只能引用 `shared` 与同一功能模块内的文件; `shared` 不能引用 `feature` 与 `app`.
  - 前端根中的文件不能引用 `offLimits` 中的目录及其别名.
  - 解析别名要配好 TypeScript 解析器 (`eslint-import-resolver-typescript` 或插件推荐的方式).
- **无障碍:** 无障碍插件的推荐规则.

生成后运行一次项目的 lint 脚本: 骨架代码要全部通过; 已有代码被误伤时先调整规则的作用范围, 不放宽规则本身.

### 项目用 oxlint 时

oxlint 没有本技能要用的边界, 字面量与 Vue 模板规则, 所以保留 oxlint 负责它已有的规则, 另加一份 ESLint flat config 只承载上面的约束规则:

- 用 `eslint-plugin-oxlint` 的 `buildFromConfigFile` 读取 `.oxlintrc.json`, 关掉 ESLint 中与 oxlint 重复的规则, 同一条规则不报两次.
- `lint` 脚本写成 `oxlint && eslint`, 先跑 oxlint.
- 插件的 hook 只运行 ESLint, 约束规则都在 ESLint 中, 所以照常生效.

## Stylelint 规则

- 用 Tailwind 时, 字面量主要出现在类名中, 已由 ESLint 拦截; 只有项目中有手写的 CSS 文件时才加 Stylelint.
- 用原生 CSS, CSS Modules 或预处理器时加 Stylelint: token 文件 (`tokenLayers` 中的文件) 之外, 禁止十六进制色值, 颜色名与颜色函数, 禁止引用原始值前缀的变量, 间距, 圆角与字号属性禁止直接写长度单位.
- 插件的 hook 只在项目根有 Stylelint 配置文件时运行 Stylelint.

## 规则文件

把 [assets/frontend-rules.md](../assets/frontend-rules.md) 复制为项目的 `.claude/rules/frontend.md`, 按模板中的说明填写:

- frontmatter 的 `paths` 写成 `<前端根>/**` (相对项目根); Nuxt 再加 `i18n/**`. Claude 读写匹配的文件时自动加载这个文件, 不需要修改 `CLAUDE.md`.
- "项目约定" 一节写本项目的事实: 前端根与别名, 各区域的路径, 组件从哪里取, 文案放在哪里, 多语言的消息写法 (React 的 ICU 写法与失效的写法), 主题怎么切换, lint 与类型检查命令.
- 软约束与硬约束速览照抄模板, 不在项目中另写一份.

已有同名文件时先对比内容, 请用户决定合并还是跳过.

## 插件的 hook

插件的 `PostToolUse` hook 在每次写入类工具调用后运行: 项目中没有清单时立即结束; 有清单且改的是前端根中的文件时, 用项目自己安装的 ESLint (样式文件再加 Stylelint) 检查这个文件, 不通过时把输出反馈给 Claude, 让它在继续之前修好. 项目没有安装对应工具时跳过.

所以写入清单之后, 本技能与之后的所有会话都会受到检查, 不需要向项目复制脚本或修改 `.claude/settings.json`.

## 硬约束与软约束的边界

不把软约束说成硬约束:

- **能静态检查 (lint 与 hook):** 页面层的原生交互元素, 原始值与字面量, 依赖边界与不许引用的目录, 无障碍的常见问题.
- **只能靠规则 (规则文件):** 出现 2 次即抽象, 不手写与库等价的复合控件, 组件先于页面, 命名.
- **检查不到的:** 经变量传入的类名与样式; Nuxt 自动导入的组件与组合式函数 (没有 import 语句). 这些写进使用说明的已知限制.
