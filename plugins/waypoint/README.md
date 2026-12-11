# WayPoint

[English](README.en.md) | 简体中文

[![WayPoint version](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FauYeCoding%2Fradish-plugins%2Fmain%2Fplugins%2Fwaypoint%2F.claude-plugin%2Fplugin.json&query=%24.version&label=waypoint)](CHANGELOG.md)

WayPoint 是一个提供实用工作流技能的 [Claude Code](https://code.claude.com) 插件. 目前涵盖仓库初始化, 提交消息生成, 大型项目引导与前端工程骨架, 之后会陆续加入更多技能. 技能生成的提交消息, 规则文件注释与项目记录都使用简体中文.

## 使用前提

- [Git](https://git-scm.com)
- `project-navigator` 与 `frontend-skeleton` 需要 [Node.js](https://nodejs.org) 22 或更高版本.
- 可选: [GitHub CLI](https://cli.github.com) (`gh`). `repo-init` 用它获取 `.gitignore` 模板, 没有安装时改为直接下载.

## 技能列表

| 技能                | 命令                                     | 用途                                                                                                                                                                                                    | 文档                                                                                     |
| ------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `commit-message`    | `/waypoint:commit-message [额外要求]`    | 根据真实的 Git 改动生成符合 Conventional Commits 的简体中文提交消息, 并按需提交或推送.                                                                                                                  | [使用说明](docs/commit-message.md)                                                       |
| `repo-init`         | `/waypoint:repo-init`                    | 初始化 Git 仓库, 编写逐条附中文注释的 `.gitignore`, `.editorconfig` 与 `.gitattributes`.                                                                                                                | [使用说明](docs/repo-init.md)                                                            |
| `project-navigator` | `/waypoint:project-navigator [参数]`     | 引导大型项目从一句需求走到确认需求, 路线, 最小骨架与逐个纵向切片的交付, 并记住进度; 也可以不立项, 用 `task` 单独做一个需求, 默认由当前会话直接实现; 立项项目中只做规划与验收, 实现交给后台的实现子代理. | [使用说明](docs/project-navigator.md), [维护文档](docs/project-navigator-maintaining.md) |
| `frontend-skeleton` | `/waypoint:frontend-skeleton [项目背景]` | 为刚建好的 React, Vue 或 Nuxt 前端项目搭工程骨架 (目录与模块边界, 设计 token 分层, 主题, 多语言, 无障碍与 lint 约束), 再把视觉设计交给设计技能.                                                         | [使用说明](docs/frontend-skeleton.md)                                                    |

`commit-message` 与 `repo-init` 会在你用自然语言提出相应请求时自动触发, 也可以用上表中的斜杠命令直接调用. `project-navigator` 与 `frontend-skeleton` 只能用斜杠命令显式调用.

## 快速上手

以一个还没有纳入版本控制的新项目为例:

1. 在项目目录中对 Claude 说 "帮我初始化这个仓库". `repo-init` 会编写三个规则文件, 执行 `git init`, 然后列出将纳入版本控制的文件请你确认.
2. 确认后说 "帮我写个提交消息". `commit-message` 会展示根据改动生成的提交消息, 你回复 `A` 提交, 或回复 `B` 提交并推送.

之后每次改完代码, 重复第 2 步即可.

要从零推进一个较大的项目, 在第 1 步之后调用 `/waypoint:project-navigator 你的需求`, 按每条回复的提示逐步推进. 完整的操作示范见 [快速上手](docs/project-navigator.md#快速上手).

## 使用提示

- 请停用其它生成提交消息的技能, 例如 `~/.claude/skills` 中的个人技能. 否则请求提交消息时, Claude 可能在两者之间任选其一.
- `project-navigator` 的 hook 由插件提供, 只在初始化过的项目中生效: 任何会话都不能直接改 `.navigator/state.json`, 调用过本技能的会话不能写 `.navigator/` 之外的文件. 不再需要时运行 `/waypoint:project-navigator uninstall`.
- `frontend-skeleton` 的 hook 也由插件提供, 只在有 `.claude/frontend-skeleton.json` 的项目中生效: Claude 每次改动前端文件后, 用项目自己安装的 ESLint 检查该文件.

## 安装

见插件市场 README 中的 [安装](../../README.md#安装) 一节.

## 变更记录

见 [CHANGELOG.md](CHANGELOG.md).

## 许可证

[MIT](../../LICENSE)
