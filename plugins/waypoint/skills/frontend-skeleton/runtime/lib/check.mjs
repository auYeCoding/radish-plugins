/**
 * @file 检查一次写入的文件: 判断是否需要检查, 运行适用的 lint 工具, 组装反馈.
 */

import path from "node:path";

import { resolveLinterScript, runLinter, selectLinters } from "./linters.mjs";
import { isUnderFrontendRoot, readFrontendRoot, toPosix } from "./manifest.mjs";

/**
 * 反馈文字的最大长度. Claude Code 会把超过 10,000 字符的 hook 输出改存为文件,
 * 只给模型看预览, 所以截断在这个长度以内.
 * @type {number}
 */
export const MAX_FEEDBACK_LENGTH = 8_000;

/**
 * 截断反馈时追加的说明.
 * @type {string}
 */
const TRUNCATION_NOTICE =
  "\n... (输出过长, 已截断; 运行项目的 lint 命令查看完整结果)";

/**
 * 检查本次写入的文件.
 *
 * @param {Record<string, any>} input hook 事件输入.
 * @param {string | undefined} projectDirectory 环境变量 `CLAUDE_PROJECT_DIR` 的值.
 * @returns {string | undefined} 给 Claude 的反馈; 不需要检查或检查通过时为 undefined.
 */
export function lintEditedFile(input, projectDirectory) {
  const rawPath = input.tool_input?.file_path;
  if (typeof rawPath !== "string" || rawPath.length === 0) {
    return undefined;
  }
  const projectRoot = path.resolve(
    projectDirectory ?? input.cwd ?? process.cwd(),
  );
  const frontendRoot = readFrontendRoot(projectRoot);
  if (frontendRoot === undefined) {
    return undefined;
  }
  const filePath = path.resolve(projectRoot, rawPath);
  const relativePath = toPosix(path.relative(projectRoot, filePath));
  if (!isUnderFrontendRoot(relativePath, frontendRoot)) {
    return undefined;
  }
  const failures = selectLinters(filePath, projectRoot)
    .map((linter) => ({
      linter,
      script: resolveLinterScript(linter, projectRoot),
    }))
    .filter(({ script }) => script !== undefined)
    .map(({ linter, script }) =>
      runLinter({ linter, script, filePath, projectRoot }),
    )
    .filter((failure) => failure !== undefined);
  return failures.length === 0
    ? undefined
    : formatFeedback(relativePath, failures);
}

/**
 * 组装反馈文字.
 *
 * @param {string} relativePath 文件相对于项目根的路径.
 * @param {string[]} failures 各工具的失败输出.
 * @returns {string} 不超过 `MAX_FEEDBACK_LENGTH` 的反馈.
 */
export function formatFeedback(relativePath, failures) {
  const text = [
    `[frontend-skeleton] ${relativePath} 没有通过 lint, 继续之前先修好.`,
    ...failures,
    "认为是误报时, 向用户说明并请用户决定; 不关闭规则, 不绕开.",
  ].join("\n\n");
  return text.length <= MAX_FEEDBACK_LENGTH
    ? text
    : `${text.slice(0, MAX_FEEDBACK_LENGTH - TRUNCATION_NOTICE.length)}${TRUNCATION_NOTICE}`;
}
