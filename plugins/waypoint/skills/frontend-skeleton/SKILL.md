---
name: frontend-skeleton
description: 为刚用官方脚手架建好的前端项目 (React, Vue, Nuxt; 含 Vite 单页应用, Electron 渲染进程, Next) 搭工程骨架: 探测结构, 定工程选型, 建目录与模块边界, 铺设计 token 的结构与主题机制, 多语言与无障碍基线, 装上 lint 约束与项目规则文件, 再把视觉设计交给设计技能. Scaffolds the engineering skeleton of a freshly scaffolded React, Vue or Nuxt frontend (structure, tokens, theming, i18n, accessibility, lint guardrails), then hands visual design to a design skill. 只能由用户显式调用 /waypoint:frontend-skeleton. 不做视觉决定, 不写业务页面, 不用于已有成型前端, 纯后端项目或只改样式.
argument-hint: "[项目背景或用途]"
disable-model-invocation: true
---

# 前端骨架

AI 写前端最常见的失败是一上来就写页面: 页面越多风格越散, 组件越重复. 本技能在写任何业务页面之前先立好工程骨架: 工程选型, 目录与模块边界, 组件复用规则, token 的结构与主题机制, 多语言, 无障碍, 以及挡住后续偏离的约束. 视觉的值 (配色, 字体, 风格) 交给设计技能, 业务页面以后由用户另行发起.

本次调用参数 (项目背景, 只用来提炼设计简述): $ARGUMENTS

## 原则

1. **只在脚手架期.** 空目录, 不支持的框架, 已有成型业务前端的项目, 都说明原因后停止 (见 `references/detection.md` 的 "前置检查").
2. **探测, 不假设.** 前端根, 别名, 各区域的路径都由探测得出, 经用户确认后写进清单; 之后的产出与约束都从清单派生, 不写死目录.
3. **不碰业务.** 不实现, 不设计, 不询问业务功能, 数据模型或具体页面. 项目背景只用来提炼一句设计简述.
4. **不碰视觉的值.** 不做, 不问配色, 字体, 默认亮暗, 主色与风格; 它们进待设计事项清单. 本技能只搭机制与结构, token 先用中性占位值.
5. **少问.** 有惯例默认的直接定 (见 `references/stack-selection.md`), 只在影响工程结构而又没有默认的分叉上提问.

## 清单与续做

清单是项目的 `.claude/frontend-skeleton.json`, 结构见 `assets/manifest.schema.json`. 它记录确认过的结构, 选型与进度 (`progress.step`), 是规则文件, lint 规则与插件 hook 的唯一来源. 写入清单后, 插件的 hook 会在每次改动前端文件后自动运行 lint.

调用时先看项目中有没有清单: 有就不重新探测, 读出 `progress.step`, 从下一步继续 (`confirmed` 接第 4 步, `integrated` 接第 6 步, `enforced` 接第 7 步, `verified` 接第 8 步, `engineering-done` 接第 9 步). 已是 `design-done` 时骨架已完成, 只按用户的要求做增量调整, 不重走流程. 上下文压缩后同样以清单为准.

每完成一步就更新 `progress.step`.

## 流程

1. **前置检查与探测:** 读 `references/detection.md`, 按其中的前置检查判断能否继续, 再探测框架, 前端根, 别名, 不许前端引用的目录, 既有约定与现状.
2. **选型:** 读 `references/stack-selection.md` 与 `references/frameworks.md`, 定工程决策, 提炼设计简述, 整理待设计事项清单.
3. **确认点 1:** 一条回复中给出: 探测结论, 工程选型, 目录规划 (`references/architecture.md`), 要安装的依赖与要运行的命令, 待设计事项清单. 末尾用选项代码块请用户确认或指出要改的地方 (不用提问框: 提问框之前的长文字可能不显示). 用户确认后写入清单, `progress.step` 为 `confirmed`.
4. **先查文档:** 对每个要落地的库与工具 (样式方案, UI 库, 多语言, lint 插件, 框架集成), 先用 Context7 查当前版本的安装与配置方式, 以查到的为准, 不凭记忆. 没有 Context7 时改读官方文档; 都核对不了时照常进行, 但在报告中写明哪些配置没有核对.
5. **集成:** 读 `references/architecture.md`, `references/design-tokens.md`, `references/i18n.md`, `references/accessibility.md`. 安装确认过的依赖, 建目录, 铺 token 三层结构与主题机制, 铺多语言, 装 UI 库并建少量基础组件, 补齐缺少的项目命令. 全部落在前端根 (Nuxt 的文案在 `i18n/locales`), 不碰不许引用的目录与打包配置. `integrated`.
6. **装约束:** 读 `references/enforcement.md`. 按清单生成 ESLint (需要时加 Stylelint) 规则, 写入 `.claude/rules/frontend.md`, 然后运行一次 lint, 修好骨架代码中的问题. `enforced`.
7. **工程验收 (确认点 2):** 先跑清单中的 lint, 类型检查与构建命令, 全部通过. 再在 `app` 区域临时挂一个展示页, 启动开发命令, 请用户在真实运行的应用中看: token 生效, 主题能在亮, 暗, 跟随系统之间切换, 语言能切换, UI 组件能渲染, 键盘能走完焦点顺序. 这是验收工程, 不是审美. 用户确认后 `verified`.
8. **清理:** 删除临时展示页与它的挂载点, 保留其余全部成果, 再跑一次 lint 与类型检查. `engineering-done`.
9. **交给设计阶段:** 读 `references/design-handoff.md`, 按其中的顺序选设计技能并交接. 设计系统完成后告诉用户 "前端骨架已完成" 并停止, 不开始写业务页面. `design-done`.

## 安全与既有约定

- 确认点 1 列出的依赖与命令, 确认后按清单执行, 不再逐条询问; 超出范围的安装, 配置修改或删除, 先说明并取得同意.
- 复用项目已有的别名, lint 与格式化配置, 不另起一套. 已有的 `.claude/rules/frontend.md` 或冲突的规则, 先请用户决定合并还是跳过.
- 不修改 `CLAUDE.md`. 规则只写在 `.claude/rules/frontend.md` 一处, 内容来自 `assets/frontend-rules.md`.
- 生成的代码遵守项目已有的编码规范与格式化工具.
- 写入被 hook 拒绝时按拒绝理由处理, 不换写法绕开. 例如本会话调用过 `project-navigator`, 它的守卫只允许写 `.navigator/`: 请用户另开一个会话调用本技能.

## 参考文件

| 文件                            | 何时读            | 内容                                               |
| ------------------------------- | ----------------- | -------------------------------------------------- |
| `references/detection.md`       | 第 1 步           | 前置检查, 判定框架, 探测项, 探测结论的格式         |
| `references/frameworks.md`      | 第 2 步起, 随时查 | 支持范围, 各框架在每个环节用的库与规则             |
| `references/stack-selection.md` | 第 2 步           | 工程决策的默认值, 设计简述, 待设计事项清单         |
| `references/architecture.md`    | 第 3, 5 步        | 区域, 单向依赖, 组件复用, UI 库的落地              |
| `references/design-tokens.md`   | 第 5 步           | token 三层, 尺寸刻度, 主题机制, 与 Tailwind 对接   |
| `references/i18n.md`            | 第 5 步           | 各框架的多语言库, 消息格式, 逻辑属性               |
| `references/accessibility.md`   | 第 5 步           | 对比度, 键盘与焦点, 语义化                         |
| `references/enforcement.md`     | 第 6 步           | lint 规则, 规则文件, 插件 hook, 硬约束与软约束边界 |
| `references/design-handoff.md`  | 第 9 步           | 选设计技能的顺序, 交接内容, 停止点                 |
| `assets/manifest.schema.json`   | 第 3 步写清单时   | 清单结构与 `progress.step` 的取值                  |
| `assets/frontend-rules.md`      | 第 6 步           | `.claude/rules/frontend.md` 的模板                 |
