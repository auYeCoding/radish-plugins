/**
 * @file task 命令: 不立项, 建一个单独任务.
 *
 * 用法: task new --slug <短名> --from <草稿>. 草稿格式见 DRAFT_FORMAT. 单独任务是
 * 不属于任何里程的切片, 建好之后用 slice 的子命令推进; 默认由编排会话直接做.
 */

import { sliceFilePath } from "../lib/paths.mjs";
import { loadSliceSpec } from "../lib/slice-file.mjs";
import { planTask } from "../lib/slice-flow.mjs";
import { WorkflowError } from "../lib/workflow-error.mjs";
import { requireSlug, writePlanFile } from "./slice.mjs";
import { openProject, readDraftJson } from "./support.mjs";

/**
 * task 命令唯一的子命令.
 * @type {string}
 */
const TASK_NEW = "new";

/**
 * 命令的用法.
 * @type {string}
 */
const USAGE = "task new --slug <短名> --from <草稿>";

/**
 * 草稿的格式说明.
 * @type {string}
 */
const DRAFT_FORMAT =
  '{"name": "任务名称", "kind": "build 或 findings, 默认 build", "interactive": "默认 true, 由本会话直接做; 交给实现子代理时写 false"}';

/**
 * 写在任务文件摘要行开头的来源.
 * @type {string}
 */
const TASK_ORIGIN = "单独任务";

/**
 * 执行 task 命令.
 *
 * @param {import("./handlers.mjs").CommandInvocation} invocation 命令调用.
 * @returns {string[]} 输出各行.
 * @throws {WorkflowError} 子命令未知, 参数不合法或任务不能开始时.
 */
export function runTask({ positionals, values, cwd, now }) {
  const [subcommand] = positionals;
  if (subcommand !== TASK_NEW) {
    throw new WorkflowError(
      `task 的用法: ${USAGE}, 草稿格式: ${DRAFT_FORMAT}.`,
    );
  }
  const slug = requireSlug(values.slug, USAGE);
  const { projectRoot, state } = openProject(cwd);
  const draft = readDraftJson(projectRoot, values.from);
  return writePlanFile({
    projectRoot,
    spec: loadSliceSpec(),
    next: planTask(state, draft ?? {}, (id) => sliceFilePath(id, slug)),
    origin: TASK_ORIGIN,
    now,
  });
}
