/**
 * @file 为一个文件选出适用的 lint 工具, 并用项目自己安装的版本检查它.
 *
 * 判定规则一律交给项目的 ESLint 与 Stylelint 配置, 本模块只负责 "在对的时机调对的
 * 工具", 不复写任何规则. 工具从项目的 `node_modules` 解析出可执行脚本, 用当前的
 * Node.js 直接运行, 不经过 shell: 文件名不会被当作命令解析, 在 Windows 上也不需要
 * 启动 `.cmd` 包装脚本.
 */

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * @typedef {object} Linter 一种 lint 工具.
 * @property {string} label 反馈中显示的名称.
 * @property {string} packageName npm 包名.
 * @property {string} binName 包 `bin` 映射中的命令名.
 * @property {ReadonlySet<string>} extensions 交给它检查的文件扩展名.
 * @property {readonly string[]} configFiles 项目根中存在其一才运行; 为空表示不要求.
 * @property {string | undefined} packageJsonKey `package.json` 中可以代替配置文件的字段.
 */

/**
 * 支持的 lint 工具, 按运行顺序排列.
 * @type {readonly Linter[]}
 */
export const LINTERS = Object.freeze([
  Object.freeze({
    label: "ESLint",
    packageName: "eslint",
    binName: "eslint",
    extensions: new Set([
      ".js",
      ".jsx",
      ".mjs",
      ".cjs",
      ".ts",
      ".tsx",
      ".mts",
      ".cts",
      ".vue",
    ]),
    configFiles: Object.freeze([]),
    packageJsonKey: undefined,
  }),
  Object.freeze({
    label: "Stylelint",
    packageName: "stylelint",
    binName: "stylelint",
    extensions: new Set([".css", ".scss", ".sass", ".less"]),
    configFiles: Object.freeze([
      ".stylelintrc",
      ".stylelintrc.json",
      ".stylelintrc.yaml",
      ".stylelintrc.yml",
      ".stylelintrc.js",
      ".stylelintrc.cjs",
      ".stylelintrc.mjs",
      "stylelint.config.js",
      "stylelint.config.cjs",
      "stylelint.config.mjs",
    ]),
    packageJsonKey: "stylelint",
  }),
]);

/**
 * 单个 lint 工具最长运行时间 (毫秒), 要小于 `hooks.json` 中的 hook 超时.
 * @type {number}
 */
export const LINT_TIMEOUT_MS = 50_000;

/**
 * 选出适用于该文件, 且项目已配置的 lint 工具.
 *
 * @param {string} filePath 待检查文件的路径.
 * @param {string} projectRoot 项目根目录的绝对路径.
 * @returns {Linter[]} 适用的工具; 没有时为空数组.
 */
export function selectLinters(filePath, projectRoot) {
  const extension = path.extname(filePath).toLowerCase();
  return LINTERS.filter(
    (linter) =>
      linter.extensions.has(extension) && isConfigured(linter, projectRoot),
  );
}

/**
 * 解析项目安装的 lint 工具的可执行脚本.
 *
 * @param {Linter} linter lint 工具.
 * @param {string} projectRoot 项目根目录的绝对路径.
 * @returns {string | undefined} 脚本的绝对路径; 项目没有安装该工具时为 undefined.
 */
export function resolveLinterScript(linter, projectRoot) {
  const manifestPath = findInstalledPackage(linter.packageName, projectRoot);
  if (manifestPath === undefined) {
    return undefined;
  }
  const { bin } = JSON.parse(readFileSync(manifestPath, "utf8"));
  const relativeScript = typeof bin === "string" ? bin : bin?.[linter.binName];
  return typeof relativeScript === "string"
    ? path.join(path.dirname(manifestPath), relativeScript)
    : undefined;
}

/**
 * 用 lint 工具检查一个文件.
 *
 * @param {object} options 参数.
 * @param {Linter} options.linter lint 工具.
 * @param {string} options.script `resolveLinterScript` 返回的脚本路径.
 * @param {string} options.filePath 待检查文件的绝对路径.
 * @param {string} options.projectRoot 项目根目录的绝对路径, 作为工作目录.
 * @returns {string | undefined} 不通过时的反馈文字; 通过, 或工具未能启动时为 undefined.
 */
export function runLinter({ linter, script, filePath, projectRoot }) {
  const result = spawnSync(process.execPath, [script, filePath], {
    cwd: projectRoot,
    encoding: "utf8",
    timeout: LINT_TIMEOUT_MS,
    windowsHide: true,
  });
  if (result.error !== undefined || result.status === 0) {
    return undefined;
  }
  const output = [result.stdout, result.stderr]
    .map((text) => (text ?? "").trim())
    .filter((text) => text.length > 0)
    .join("\n");
  const status = result.status ?? result.signal ?? "unknown";
  return output.length > 0
    ? `${linter.label} 未通过 (退出码 ${status}):\n${output}`
    : `${linter.label} 未通过 (退出码 ${status}), 没有输出.`;
}

/**
 * 按 Node.js 的查找顺序, 从项目根向上逐级寻找已安装包的 `package.json`.
 *
 * 不用 `require.resolve`: 包的 `exports` 字段可能不导出 `package.json`.
 *
 * @param {string} packageName npm 包名.
 * @param {string} projectRoot 项目根目录的绝对路径.
 * @returns {string | undefined} `package.json` 的绝对路径; 没有安装时为 undefined.
 */
function findInstalledPackage(packageName, projectRoot) {
  const candidate = path.join(
    projectRoot,
    "node_modules",
    packageName,
    "package.json",
  );
  if (existsSync(candidate)) {
    return candidate;
  }
  const parent = path.dirname(projectRoot);
  return parent === projectRoot
    ? undefined
    : findInstalledPackage(packageName, parent);
}

/**
 * 判断项目是否为该工具提供了配置.
 *
 * @param {Linter} linter lint 工具.
 * @param {string} projectRoot 项目根目录的绝对路径.
 * @returns {boolean} 不要求配置, 或找到配置时为 true.
 */
function isConfigured(linter, projectRoot) {
  if (linter.configFiles.length === 0) {
    return true;
  }
  if (
    linter.configFiles.some((name) => existsSync(path.join(projectRoot, name)))
  ) {
    return true;
  }
  return (
    linter.packageJsonKey !== undefined &&
    readPackageJson(projectRoot)?.[linter.packageJsonKey] !== undefined
  );
}

/**
 * 读取项目根的 `package.json`.
 *
 * @param {string} projectRoot 项目根目录的绝对路径.
 * @returns {Record<string, unknown> | undefined} 解析结果; 不存在或无法解析时为 undefined.
 */
function readPackageJson(projectRoot) {
  try {
    return JSON.parse(
      readFileSync(path.join(projectRoot, "package.json"), "utf8"),
    );
  } catch {
    return undefined;
  }
}
