# 设计 token 与主题

目的: 铺好 token 的结构与主题切换机制, 作为样式的唯一来源, 落到前端根的 `styles` 区域. 本技能只搭结构, 先填一套中性的占位值让管道跑通; 真实的值由设计阶段填进这套结构 (见 design-handoff.md), 本技能不定颜色与字体.

结构与 UI 库的约定对齐: 源码型 UI 库 (shadcn/ui, shadcn-vue) 生成的主题 CSS 与组件源码直接依赖它的变量名与暗色写法, 另起一套会让库的组件失效, 以后每次拉取新组件都要改.

## 颜色: 三层

| 层     | 回答     | 例子                                                               | 谁能引用           |
| ------ | -------- | ------------------------------------------------------------------ | ------------------ |
| 原始值 | 有什么   | `--palette-neutral-950: oklch(0.145 0 0)`                          | 只有语义层与组件层 |
| 语义   | 干什么用 | 沿用 UI 库的变量名: `--background`, `--foreground`, `--primary` 等 | 组件与页面         |
| 组件   | 特例     | `--button-danger-bg: var(--destructive)`, 按需建                   | 对应的组件         |

组件与页面只引用语义层与组件层, 不引用原始值, 更不写字面量. 换主题或品牌时只改语义层的指向, 不用打开任何组件.

- 原始值统一用一个前缀 (默认 `--palette-`), 前缀记进清单的 `tokenLayers.primitivePrefix`. lint 靠这个前缀识别 "引用了原始值".
- 语义层沿用 UI 库的变量名; 没有 UI 库或库没有对应角色时, 按同样的风格命名 (角色名, 不带 `color-` 前缀, 例如 `--warning` 与 `--warning-foreground`). `color-` 前缀留给 Tailwind 的主题变量.
- UI 库初始化时生成的主题 CSS 把颜色字面量直接写在语义变量上. 落地时把这些字面量移进原始值文件, 语义变量改为引用原始值; 库的中性色正好作为占位值.

## 尺寸: 一套刻度

间距, 圆角, 字号, 阴影用一套刻度 (Tailwind 的间距刻度, UI 库基于 `--radius` 的圆角刻度), 页面与功能组件只用刻度中的值, 不写任意的长度字面量. 尺寸不再分语义层: 多数设计系统也直接使用刻度.

## 文件

```text
<前端根>/styles/
  tokens.primitives.css   原始值, 与 theme.css 一起是仅有的允许出现颜色字面量的文件
  tokens.semantic.css     语义层, 只引用原始值, 亮色在 :root, 暗色在 .dark
  tokens.components.css   组件层, 按需建, 没有时不建
  theme.css               汇总入口: 引入以上文件, 暗色变体, 与 Tailwind 对接
```

UI 库要求的全局 CSS 入口 (例如 `components.json` 中的 `tailwind.css`) 指向 `theme.css`. 各文件的真实路径记进清单的 `tokenLayers`. 中性占位值本身也要满足下方的对比度要求.

## 主题机制

暗色沿用 UI 库的写法: `<html>` 上有 `dark` 类时生效.

```css
:root {
  --background: var(--palette-neutral-0);
  --foreground: var(--palette-neutral-950);
}

.dark {
  --background: var(--palette-neutral-950);
  --foreground: var(--palette-neutral-50);
}
```

- **三种选择:** 亮, 暗, 跟随系统, 默认跟随系统. 跟随系统时由脚本按 `prefers-color-scheme` 加或去掉 `dark` 类, 并监听系统切换. 不要用 "没有某个属性就是暗色" 一类的选择器, 那会让暗色变成默认.
- **用成熟的库切换, 不自己写:** 各框架用的库见 frameworks.md 的 "主题切换". 它们负责保存用户的选择, 在页面渲染前写好类名 (避免首屏闪烁), 以及服务端渲染时的一致.
- **`dark:` 前缀:** 页面与功能组件不写, 语义 token 已经随主题变化; 只有 `components/ui` 中 UI 库自带的写法保留. Tailwind 的暗色变体按 UI 库的写法定义为跟随 `dark` 类 (`@custom-variant dark (&:is(.dark *))`).
- **多品牌:** 多套语义层的指向, 组件与原始值都不动.

用什么主色, 暗色怎么调, 品牌各用什么色, 属于设计决定, 由设计阶段填进这套机制.

## 与 Tailwind 对接 (Tailwind v4)

Tailwind v4 在 CSS 中配置主题. 在 `theme.css` 中:

1. 用 `@theme` 中的 `--color-*: initial` 去掉 Tailwind 的默认色板, 让 `bg-blue-500` 这类直接引用原始色的类不存在. 再补回 `--color-white` 与 `--color-black`: UI 库的组件源码会用到 `text-white`, `bg-black/50` 一类写法.
2. 用 `@theme inline` 把语义层暴露成主题变量, 例如 `--color-background: var(--background)`, 于是 `bg-background` 落到语义 token. UI 库生成的这一段原样保留.
3. 原始值不进 `@theme`, 所以不会生成对应的类.

具体写法以 Context7 查到的 Tailwind 与 UI 库当前文档为准. 不用 Tailwind 时, 组件直接用 `var(--background)` 这类语义变量, 由 Stylelint 检查 (见 enforcement.md).

## token 源文件 (可选)

需要接 Figma 或多端产物时, 再用符合 W3C 设计 token 格式 (DTCG) 的 JSON 作为源, 由 Style Dictionary 生成 CSS. 骨架阶段默认手写 CSS 变量, 但命名与分层与这套格式一致, 以后升级不用改名.

## 对比度

设计阶段填入颜色后, 正文与背景的对比度要满足 WCAG AA (正文不低于 4.5:1, 大字不低于 3:1), 明暗两套都要满足. 这一条也是无障碍基线的一部分, 见 accessibility.md.
