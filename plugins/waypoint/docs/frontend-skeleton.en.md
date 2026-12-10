# frontend-skeleton

English | [简体中文](frontend-skeleton.md)

[Back to WayPoint](../README.en.md)

Builds the engineering skeleton of a frontend project you have just created with an official scaffolding tool: it detects the project structure, settles the engineering choices, sets up directories and module boundaries, lays down the structure of design tokens and the theme mechanism, adds an i18n and accessibility baseline, installs lint guardrails and a project rules file, and finally hands visual design to a design skill. With the skeleton in place first, adding more pages does not lead to scattered styles or duplicated components.

This skill makes no visual decisions (colors, fonts, style) and writes no business pages.

## When to use it

- You have just created a project with `npm create vite`, `npm create nuxt`, `create-next-app`, or `electron-vite`, and have not written any business pages yet.
- Supported frameworks: React (Vite single-page app, Electron renderer, Next.js), Vue (Vite single-page app, Electron renderer), and Nuxt.

It stops in these cases: an empty directory (create the project with an official scaffolding tool first), other frameworks (Angular, Svelte, Solid, and so on), projects that already have an established business frontend, backend-only projects, and requests to change only a theme color or a single style.

## How to invoke

It can only be invoked explicitly with the slash command: `/waypoint:frontend-skeleton [project background or purpose]`.

The project background is optional, for example `/waypoint:frontend-skeleton secure notes app that stores passwords and bank cards`. It is used only to write a one-sentence design brief for the design stage, never to implement features.

## Workflow

1. **Preconditions and detection.** Identifies the framework, the frontend root, path aliases, directories the frontend must not import (such as `src/main` and `src/preload` in Electron), and the existing lint setup, styling, UI library, and i18n.
2. **Choices.** Proposes conventional defaults: Tailwind CSS, a source-based UI library (shadcn/ui or shadcn-vue), the i18n library of the framework, and CSS-variable theming. It asks only about real forks, never about business features or visuals.
3. **Checkpoint 1.** Shows you, in one reply, the detection results, the choices, the directory plan, the dependencies to install and commands to run, and the list of pending design items. Once you confirm, it writes the manifest `.claude/frontend-skeleton.json`.
4. **Integration.** Checks the current official documentation of every library before configuring it. Creates the directories, tokens and theme, i18n, the UI library with a few base components, and any missing lint and type-check commands.
5. **Guardrails.** Generates lint rules, writes the project rules file `.claude/rules/frontend.md`, and runs lint to fix the skeleton code.
6. **Checkpoint 2: engineering check.** After lint, type check, and build all pass, it mounts a temporary showcase page and asks you to check theme switching, language switching, component rendering, and keyboard focus in the running app.
7. **Cleanup.** Removes the showcase page and keeps everything else.
8. **Hand-off to design.** Asks whether to start the design stage now, then hands the pending design items to a design skill. The skeleton is done when the design system is done; it does not go on to write business pages.

If the work is interrupted, invoking the skill again resumes from the progress recorded in the manifest.

## What each framework uses

| Area                 | React                         | Vue                                 | Nuxt                              |
| -------------------- | ----------------------------- | ----------------------------------- | --------------------------------- |
| UI library           | shadcn/ui (Radix UI)          | shadcn-vue (Reka UI)                | shadcn-vue, through `shadcn-nuxt` |
| i18n                 | react-i18next + `i18next-icu` | vue-i18n                            | `@nuxtjs/i18n`                    |
| Accessibility checks | `eslint-plugin-jsx-a11y`      | `eslint-plugin-vuejs-accessibility` | Same as Vue                       |

See [frameworks.md](../skills/frontend-skeleton/references/frameworks.md) for the full table. A styling approach, UI library, or i18n library the project already uses is kept rather than duplicated.

## What appears in your project

| Location                            | Contents                                                                                            | Committed |
| ----------------------------------- | --------------------------------------------------------------------------------------------------- | --------- |
| Directories under the frontend root | `app`, `features`, `components` (with `components/ui`), `lib`, `styles`, `locales`                  | Yes       |
| `<frontend root>/styles/`           | Primitive, semantic, and component token files and the theme entry, with neutral placeholder values | Yes       |
| ESLint (and Stylelint) config       | Added guardrail rules, scoped to the frontend root                                                  | Yes       |
| `.claude/frontend-skeleton.json`    | Manifest: the confirmed structure, choices, and progress                                            | Yes       |
| `.claude/rules/frontend.md`         | Project rules, loaded automatically when Claude reads or writes frontend files                      | Yes       |

It does not modify `CLAUDE.md`, copy scripts into the project, or change `.claude/settings.json`.

## Guardrails

**Checked by lint (applies to everyone, including CI):**

- Styles use tokens only: no color literals, no references to primitive token variables, and no Tailwind arbitrary values with color or length literals (such as `bg-[#fff]`), and no `dark:` prefix in pages and feature components. Tailwind's default palette is removed.
- The page layer does not use native `button`, `input`, `select`, `textarea`, or `a` elements; it uses components from `components/`.
- `components/ui` holds the source generated by the UI library. The two rules above do not apply there, so it stays as generated and needs no edits when you add components or upgrade.
- Dependencies point one way: `app` may import features and the shared layer, features do not import each other, and the shared layer does not import features. Frontend code does not import the forbidden directories.
- The recommended rules of the accessibility plugin.

**Reminded by the rules file (lint cannot check these):** reuse the library and existing components first, do not hand-roll composite controls the library already provides, extract a component the second time similar UI appears, build components before pages, and route user-facing text through i18n.

**The plugin hook:** once a project has the manifest, every time Claude edits a file under the frontend root, the plugin checks that file with the project's own ESLint (plus Stylelint for style files) and asks Claude to fix any failure first. In projects without the manifest the hook exits immediately and does nothing.

## Theme mechanism

It follows the UI library's conventions: semantic tokens keep the library's variable names (such as `--background` and `--primary`), light values live in `:root` and dark values in `.dark`, and dark mode applies when `<html>` has the `dark` class. You can switch between light, dark, and following the system, which is the default. Switching is handled by a mature library for each framework (`next-themes` for Next, VueUse `useColorMode` for Vue, `@nuxtjs/color-mode` for Nuxt), which saves the choice and avoids a flash on first paint.

## Who handles the design stage

The first available option is used:

1. The `ui-ux-pro-max` plugin (`brand` sets the direction, `design-system` fills in the token values).
2. The agent's built-in frontend design skill, such as Claude's official `frontend-design`.
3. If neither is available, the list of pending design items is handed to you.

## FAQ

**Why does it say my project is not supported?**

This skill is only for React, Vue, and Nuxt projects at the scaffolding stage. For an empty directory, create the project with an official scaffolding tool first; projects that already have business pages are out of scope.

**Will it pick colors and fonts for me?**

No. Tokens start with neutral placeholder values; colors, fonts, and style are decided by the design-stage skill.

**Can I use only one language?**

Yes. i18n is set up by default, but having messages for only one language is fine. If you do not want i18n at all, remove it at checkpoint 1.

**What if I think a lint error is a false positive?**

Claude explains it and asks you to decide. It never disables a rule on its own.

**What if I closed the session halfway?**

Invoke `/waypoint:frontend-skeleton` again. It resumes from the progress recorded in the manifest.

## Known limitations

- Dependency boundaries are checked only for explicit imports. Components and composables auto-imported by Nuxt have no import statement and cannot be checked; code in `features/` must be imported explicitly, so boundaries between features are still checked.
- Class names and styles passed through variables are not checked by lint.
- Rules such as "extract on the second occurrence" and "do not hand-roll equivalent controls" are only reminders in the rules file, not deterministic checks.
- Rules are generated only for ESLint flat config; projects still on legacy `.eslintrc` need to migrate first. Projects that use oxlint (the default in recent `create-vite` templates) keep oxlint and get an additional ESLint config that holds only the guardrail rules; the `lint` script runs oxlint first, then ESLint.
- The plugin hook runs in every project where the plugin is installed, starting Node.js once more per write-tool call; in projects without the manifest it exits immediately.
- The plugin hook looks for ESLint and its config from the session's project root. In a monorepo where the frontend is a package in a subdirectory, start the session in that package's directory.
- The reference files live in the plugin directory, not in your project. In the default permission mode, you are asked to approve the first read. Headless mode (`claude -p`) cannot ask, so add the plugin's skill directory with `--add-dir`.
- A session that has invoked `project-navigator` can only write to `.navigator/`, so invoke this skill in a new session.
