/**
 * @file frontend-skeleton 测试共用的辅助函数: 临时项目, 假的 lint 工具, 调用 hook.
 */

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { MANIFEST_PATH } from "../../plugins/waypoint/skills/frontend-skeleton/runtime/lib/manifest.mjs";

/**
 * 插件中技能目录的绝对路径.
 * @type {string}
 */
export const SKILL_DIRECTORY = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "plugins",
  "waypoint",
  "skills",
  "frontend-skeleton",
);

/**
 * 插件中 hook 入口的绝对路径.
 * @type {string}
 */
export const PLUGIN_HOOK = path.join(SKILL_DIRECTORY, "runtime", "hook.mjs");

/**
 * 假的 lint 工具遇到含有此标记的文件时判为不通过.
 * @type {string}
 */
export const FAILURE_MARKER = "LINT_FAILURE";

/**
 * 临时项目目录名的前缀, 带空格与中文以覆盖路径处理.
 * @type {string}
 */
const TEMPORARY_PREFIX = "前端骨架 测试-";

/**
 * 假 lint 工具的脚本: 输出收到的文件路径, 文件含失败标记时以退出码 1 结束.
 * @type {string}
 */
const FAKE_LINTER_SCRIPT = `import { readFileSync } from "node:fs";
const file = process.argv[2];
const text = readFileSync(file, "utf8");
if (text.includes("${FAILURE_MARKER}")) {
  console.log(\`problem in \${file}\`);
  process.exit(1);
}
`;

/**
 * 建一个临时项目, 测试结束时删除.
 *
 * @param {import("node:test").TestContext} context 测试上下文.
 * @returns {string} 项目根目录的绝对路径.
 */
export function createProject(context) {
  const root = mkdtempSync(path.join(os.tmpdir(), TEMPORARY_PREFIX));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(path.join(root, "package.json"), "{}\n");
  return root;
}

/**
 * 写入项目清单.
 *
 * @param {string} root 项目根目录.
 * @param {string} frontendRoot 清单中的前端根.
 * @returns {void}
 */
export function writeManifest(root, frontendRoot) {
  writeProjectFile(root, MANIFEST_PATH, JSON.stringify({ frontendRoot }));
}

/**
 * 在项目的 `node_modules` 中装一个假的 lint 工具.
 *
 * @param {string} root 项目根目录.
 * @param {string} packageName 包名, 如 eslint.
 * @returns {void}
 */
export function installFakeLinter(root, packageName) {
  const directory = path.join("node_modules", packageName);
  writeProjectFile(
    root,
    path.join(directory, "package.json"),
    JSON.stringify({
      name: packageName,
      type: "module",
      bin: { [packageName]: "bin/cli.js" },
    }),
  );
  writeProjectFile(
    root,
    path.join(directory, "bin", "cli.js"),
    FAKE_LINTER_SCRIPT,
  );
}

/**
 * 在项目中写一个文件, 自动建上级目录.
 *
 * @param {string} root 项目根目录.
 * @param {string} relativePath 相对于项目根的路径.
 * @param {string} content 文件内容.
 * @returns {string} 文件的绝对路径.
 */
export function writeProjectFile(root, relativePath, content) {
  const file = path.join(root, relativePath);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
  return file;
}

/**
 * 以插件 hook 的方式运行入口脚本.
 *
 * @param {string} root 项目根目录, 作为 `CLAUDE_PROJECT_DIR`.
 * @param {string} filePath 写入工具的目标文件.
 * @returns {Record<string, unknown> | undefined} hook 输出的 JSON; 没有输出时为 undefined.
 */
export function runHook(root, filePath) {
  const result = spawnSync(process.execPath, [PLUGIN_HOOK], {
    input: JSON.stringify({
      hook_event_name: "PostToolUse",
      tool_name: "Write",
      tool_input: { file_path: filePath },
      cwd: root,
    }),
    encoding: "utf8",
    env: { ...process.env, CLAUDE_PROJECT_DIR: root },
  });
  if (result.status !== 0) {
    throw new Error(`hook 退出码 ${result.status}: ${result.stderr}`);
  }
  const output = result.stdout.trim();
  return output.length === 0 ? undefined : JSON.parse(output);
}
