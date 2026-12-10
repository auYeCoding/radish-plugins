/**
 * @file hook 测试: 没有清单或不在前端根下时不做事, 用项目安装的 lint 工具检查文件,
 * 不经过 shell, 反馈截断, 以及插件 `hooks.json` 的接线.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import {
  MAX_FEEDBACK_LENGTH,
  formatFeedback,
} from "../../plugins/waypoint/skills/frontend-skeleton/runtime/lib/check.mjs";
import {
  isUnderFrontendRoot,
  readFrontendRoot,
} from "../../plugins/waypoint/skills/frontend-skeleton/runtime/lib/manifest.mjs";
import {
  FAILURE_MARKER,
  SKILL_DIRECTORY,
  createProject,
  installFakeLinter,
  runHook,
  writeManifest,
  writeProjectFile,
} from "./helpers.mjs";

test("hook: 项目中没有清单时不做任何事", (context) => {
  const root = createProject(context);
  installFakeLinter(root, "eslint");
  const file = writeProjectFile(root, "src/App.tsx", FAILURE_MARKER);
  assert.equal(runHook(root, file), undefined);
});

test("hook: 前端根之外的文件不检查", (context) => {
  const root = createProject(context);
  writeManifest(root, "src/renderer/src");
  installFakeLinter(root, "eslint");
  const file = writeProjectFile(root, "src/main/index.ts", FAILURE_MARKER);
  assert.equal(runHook(root, file), undefined);
});

test("hook: 前端根中的文件通过检查时没有输出, 不通过时反馈给 Claude", (context) => {
  const root = createProject(context);
  writeManifest(root, "./src/");
  installFakeLinter(root, "eslint");
  const clean = writeProjectFile(root, "src/App.tsx", "export {};\n");
  assert.equal(runHook(root, clean), undefined);

  const broken = writeProjectFile(root, "src/Page.vue", FAILURE_MARKER);
  const output = runHook(root, broken);
  assert.equal(output?.decision, "block");
  assert.match(String(output?.reason), /src\/Page\.vue 没有通过 lint/u);
  assert.match(String(output?.reason), /ESLint 未通过 \(退出码 1\)/u);
});

test("hook: 文件名中的特殊字符原样传给工具, 不经过 shell", (context) => {
  const root = createProject(context);
  writeManifest(root, "src");
  installFakeLinter(root, "eslint");
  const file = writeProjectFile(root, "src/a&b 'c$(x).tsx", FAILURE_MARKER);
  const output = runHook(root, file);
  assert.ok(String(output?.reason).includes(`problem in ${file}`));
});

test("hook: 项目没有安装工具时放行", (context) => {
  const root = createProject(context);
  writeManifest(root, "src");
  const file = writeProjectFile(root, "src/App.tsx", FAILURE_MARKER);
  assert.equal(runHook(root, file), undefined);
});

test("hook: 样式文件只在项目有 Stylelint 配置时检查", (context) => {
  const root = createProject(context);
  writeManifest(root, "src");
  installFakeLinter(root, "stylelint");
  const file = writeProjectFile(root, "src/styles/a.css", FAILURE_MARKER);
  assert.equal(runHook(root, file), undefined);

  writeProjectFile(root, "stylelint.config.mjs", "export default {};\n");
  assert.match(
    String(runHook(root, file)?.reason),
    /Stylelint 未通过 \(退出码 1\)/u,
  );
});

test("清单: 前端根的规范化与范围判断", (context) => {
  const root = createProject(context);
  assert.equal(readFrontendRoot(root), undefined);
  writeManifest(root, ".\\src\\renderer\\src\\");
  assert.equal(readFrontendRoot(root), "src/renderer/src");
  assert.equal(
    isUnderFrontendRoot("src/renderer/src/App.tsx", "src/renderer/src"),
    true,
  );
  assert.equal(
    isUnderFrontendRoot("src/renderer/srcx/App.tsx", "src/renderer/src"),
    false,
  );
  assert.equal(isUnderFrontendRoot("app.vue", "."), true);
  assert.equal(isUnderFrontendRoot("../other/app.vue", "."), false);
});

test("反馈: 超长输出截断在上限以内", () => {
  const feedback = formatFeedback("src/App.tsx", [
    "x".repeat(MAX_FEEDBACK_LENGTH * 2),
  ]);
  assert.ok(feedback.length <= MAX_FEEDBACK_LENGTH);
  assert.match(feedback, /已截断/u);
});

test("配置: 插件级 PostToolUse hook 用不经过 shell 的写法指向本技能的入口", () => {
  const config = JSON.parse(
    readFileSync(
      path.join(SKILL_DIRECTORY, "..", "..", "hooks", "hooks.json"),
      "utf8",
    ),
  );
  const entry = config.hooks.PostToolUse.find((item) =>
    item.hooks.some((hook) => hook.args?.[0]?.includes("frontend-skeleton")),
  );
  assert.ok(entry);
  assert.match(entry.matcher, /Write/u);
  assert.match(entry.matcher, /Edit/u);
  const hook = entry.hooks[0];
  assert.equal(hook.command, "node");
  assert.deepEqual(hook.args, [
    "${CLAUDE_PLUGIN_ROOT}/skills/frontend-skeleton/runtime/hook.mjs",
  ]);
});
