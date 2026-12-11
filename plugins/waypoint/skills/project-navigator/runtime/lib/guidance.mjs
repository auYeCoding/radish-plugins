/**
 * @file 下一动作与进展: "接下来做什么" 的唯一来源.
 *
 * 按状态与切片文件中的事实计算, status 命令与 hook 的位置提醒共用. 这里只给出
 * 动作与要运行的命令, 做法的细节在参考文件中.
 */

import { existsSync } from "node:fs";
import path from "node:path";

import {
  ISSUE_STATUSES,
  issuesOwnedBy,
  openIssues,
  readIssues,
} from "./issues.mjs";
import {
  BACKLOG_FILE,
  COMMAND_NAME,
  FINDINGS_DIRECTORY,
  ISSUES_FILE,
  REQUIREMENTS_FILE,
} from "./paths.mjs";
import {
  activeSlice,
  currentMilestone,
  isBuiltInSession,
  isMilestoneSettled,
  isSliceSettled,
  nextPendingSlice,
} from "./roadmap.mjs";
import {
  PARTS,
  SECTIONS,
  VERDICT_CLASSES,
  classifyVerdicts,
  loadSliceSpec,
  partSpec,
  readResultStatus,
  readSliceFile,
  readVerdicts,
  sectionTitle,
} from "./slice-file.mjs";
import {
  SLICE_STATUSES,
  SLICE_STATUS_LABELS,
  STAGES,
  STAGE_LABELS,
} from "./state.mjs";

/**
 * 自动补做的轮次上限: 本轮轮次大于它时, 不再默认补做, 由用户在收窄标准与再补一轮
 * 之间决定.
 * @type {number}
 */
export const REDO_ROUND_LIMIT = 2;

/**
 * @typedef {import("./state.mjs").NavigatorState} NavigatorState
 * @typedef {import("./state.mjs").SliceState} SliceState
 * @typedef {import("./slice-file.mjs").SliceSpec} SliceSpec
 */

/**
 * @typedef {object} ProgressFacts 计算下一动作需要的, 不在状态文件中的事实.
 * @property {boolean} hasRequirements 需求文件是否已经写入.
 * @property {string} resultStatus 进行中切片的执行状态; 没有时为空字符串.
 * @property {number} verdictCount 标准核对表的行数; 还没有填写时为 0.
 * @property {string[]} verdictProblems 标准核对表中的问题.
 * @property {string} verdictClass 标准核对结果的归类, 见 VERDICT_CLASSES.
 * @property {number} openIssueCount 没有解决的遗留问题数.
 * @property {string[]} issueProblems 遗留问题表中不合规的地方.
 * @property {string[]} ownedIssueIds 归属进行中切片, 还没有解决的遗留问题编号.
 */

/**
 * 读取计算下一动作需要的事实.
 *
 * @param {string} projectRoot 项目根目录.
 * @param {NavigatorState} state 状态.
 * @param {SliceSpec} [spec] 切片文件规格.
 * @returns {ProgressFacts} 事实.
 */
export function readFacts(projectRoot, state, spec = loadSliceSpec()) {
  const slice = activeSlice(state)?.slice;
  const parsed =
    slice === undefined
      ? undefined
      : readSliceFile(projectRoot, slice.file, spec);
  const verdicts = readVerdicts(parsed, spec);
  const { issues, problems } = readIssues(projectRoot);
  return {
    hasRequirements: existsSync(path.join(projectRoot, REQUIREMENTS_FILE)),
    resultStatus: readResultStatus(parsed, spec),
    verdictCount: verdicts.rows.length,
    verdictProblems: verdicts.problems,
    verdictClass: classifyVerdicts(verdicts.rows, spec),
    openIssueCount: openIssues(issues).length,
    issueProblems: problems,
    ownedIssueIds:
      slice === undefined
        ? []
        : issuesOwnedBy(issues, slice.id).map((issue) => issue.id),
  };
}

/**
 * 描述遗留问题的数量.
 *
 * @param {ProgressFacts} facts 事实.
 * @returns {string} 一行描述.
 */
export function issuesLine(facts) {
  if (facts.issueProblems.length > 0) {
    return `表格有问题, 计数不可信, 先修正: ${facts.issueProblems.join(" ")}`;
  }
  return facts.openIssueCount === 0
    ? `没有未解决的 (${ISSUES_FILE})`
    : `${facts.openIssueCount} 条未解决, 见 ${ISSUES_FILE}`;
}

/**
 * 描述当前位置: 阶段, 里程, 切片与环节.
 *
 * @param {NavigatorState} state 状态.
 * @returns {string} 一行进展.
 */
export function progressLine(state) {
  const active = activeSlice(state);
  const milestone = currentMilestone(state);
  const head =
    state.stage !== STAGES.slicing || milestone === undefined
      ? `阶段 ${STAGE_LABELS[state.stage]}`
      : `里程 ${milestone.id} ${milestone.name} (${milestone.slices.filter(isSliceSettled).length}/${milestone.slices.length})`;
  if (active === undefined || state.current === null) {
    return head;
  }
  const { slice } = active;
  const unit = active.milestone === undefined ? "单独任务" : "切片";
  return `${head} > ${unit} ${slice.id} ${slice.name} [${SLICE_STATUS_LABELS[slice.status]}, 第 ${state.current.round} 轮]`;
}

/**
 * 计算下一动作.
 *
 * @param {NavigatorState} state 状态.
 * @param {ProgressFacts} facts 不在状态文件中的事实.
 * @param {SliceSpec} [spec] 切片文件规格.
 * @returns {string} 下一动作.
 */
export function nextAction(state, facts, spec = loadSliceSpec()) {
  const active = activeSlice(state)?.slice;
  if (active !== undefined) {
    return sliceAction(active, state.current?.round ?? 1, facts, spec);
  }
  if (state.stage === STAGES.finished) {
    return `项目已确认收尾. 用户提出新的工作时: 一个单独的需求按 ${command("ref task")} 做成单独任务; 其余按 ${command("ref change")} 处理: 更新需求, 用 roadmap 追加里程.`;
  }
  if (state.stage === STAGES.intake) {
    return intakeAction(state, facts);
  }
  return betweenSlicesAction(state);
}

/**
 * 把命令写成可以直接运行的形式.
 *
 * @param {string} args 命令名与参数.
 * @returns {string} 带反引号的完整命令.
 */
export function command(args) {
  return `\`${COMMAND_NAME} ${args}\``;
}

/**
 * 写出收窄一条标准的做法: 用户同意后把切片目标用不到的部分移出完成标准.
 *
 * @param {SliceSpec} spec 切片文件规格.
 * @returns {string} 一步动作, 不带句号.
 */
export function narrowingStep(spec) {
  return `经用户同意收窄这条标准: 用 Edit 改写计划中的这条完成标准, 只留切片目标要用到的部分, 结论改成 "${spec.verdicts.narrowed}", 证据写用户的原话, 移出了什么与它的去向 (待办, 或遗留问题标为${ISSUE_STATUSES.dropped})`;
}

/**
 * 写出由编排会话直接实现单独任务的做法.
 *
 * @param {SliceSpec} spec 切片文件规格.
 * @returns {string} 一步动作, 不带句号.
 */
export function inSessionBuildStep(spec) {
  return `这个单独任务由本会话直接实现: 先运行 ${command("ref executor")} 读实现手册 (开头写明了本会话直接实现时的不同), 按手册与计划写代码并自测; 做完后填写 "${partSpec(spec, PARTS.result).heading}" 段, 把 "${sectionTitle(spec, SECTIONS.status)}" 改成 "${spec.doneStatus}", 运行 ${command("slice review")}`;
}

/**
 * 立项阶段的下一动作.
 *
 * @param {NavigatorState} state 状态.
 * @param {ProgressFacts} facts 事实.
 * @returns {string} 下一动作.
 */
function intakeAction(state, facts) {
  if (!facts.hasRequirements && state.tasks.length > 0) {
    return `没有进行中的单独任务, 等待用户提出新需求: 一个单独的需求按 ${command("ref task")} 做; 用户要把项目整体规划起来时, 按 ${command("ref intake")} 立项.`;
  }
  if (!facts.hasRequirements) {
    return `立项: 先运行 ${command("ref intake")} 读立项步骤; 与用户逐个确认需求后写入 ${REQUIREMENTS_FILE}. 本次调用参数以 task 开头时不立项, 按 ${command("ref task")} 做单独任务.`;
  }
  if (
    state.project.organization === null ||
    state.project.verification === null
  ) {
    return `登记项目设置: 运行 ${command("setup")} 查看建议, 与用户确认模块组织方式与验证方式后, 用 ${command("setup --from <草稿>")} 登记.`;
  }
  return `写路线: 按 ${command("ref intake")} 的 "路线" 一节写草稿, 运行 ${command("roadmap --from <草稿>")}.`;
}

/**
 * 没有进行中的切片时的下一动作.
 *
 * @param {NavigatorState} state 状态.
 * @returns {string} 下一动作.
 */
function betweenSlicesAction(state) {
  const milestone = currentMilestone(state);
  if (milestone === undefined) {
    return `全部里程已完成: 向用户说明成果, 用户确认后运行 ${command("finish")}; 还有新的工作时用 roadmap 追加里程.`;
  }
  const pending = nextPendingSlice(state);
  if (pending !== undefined) {
    return `为切片 ${pending.id} "${pending.name}" 写计划: 先读相关代码, 再运行 ${command(`slice plan ${pending.id} --slug <短名>`)}, 做法见 ${command("ref slice-loop")}.`;
  }
  if (isMilestoneSettled(milestone)) {
    return `里程复查 (${command("ref slice-loop")} 的 "里程复查"): 对照里程目标向用户说明达成情况, 整理 ${BACKLOG_FILE}, 确认 ${ISSUES_FILE} 中没有归属已结束切片的问题, 用 roadmap 排出下一个里程的切片; 用户确认后运行 ${command(`milestone done ${milestone.id}`)}.`;
  }
  return `为里程 ${milestone.id} "${milestone.name}" 排出切片: 写路线草稿, 运行 ${command("roadmap --from <草稿>")}.`;
}

/**
 * 有进行中的切片时的下一动作.
 *
 * @param {SliceState} slice 进行中的切片.
 * @param {number} round 本轮轮次.
 * @param {ProgressFacts} facts 事实.
 * @param {SliceSpec} spec 切片文件规格.
 * @returns {string} 下一动作.
 */
function sliceAction(slice, round, facts, spec) {
  if (slice.status === SLICE_STATUSES.planned) {
    const after = !slice.interactive
      ? ", 按输出在后台派实现子代理"
      : isBuiltInSession(slice)
        ? "; 这个单独任务由本会话直接实现, 开工之前不写业务文件"
        : "; 这是交互式切片, 开工后在本会话执行";
    return `填写切片文件 ${slice.file} 的 "${partSpec(spec, PARTS.plan).heading}" 段, 然后运行 ${command("slice start")}${after}.`;
  }
  if (slice.status === SLICE_STATUSES.running) {
    return runningAction(slice, facts, spec);
  }
  return reviewingAction(slice, round, facts, spec);
}

/**
 * 切片在实现中时的下一动作.
 *
 * @param {SliceState} slice 进行中的切片.
 * @param {ProgressFacts} facts 事实.
 * @param {SliceSpec} spec 切片文件规格.
 * @returns {string} 下一动作.
 */
function runningAction(slice, facts, spec) {
  const resultHeading = partSpec(spec, PARTS.result).heading;
  const statusTitle = sectionTitle(spec, SECTIONS.status);
  if (facts.resultStatus === spec.doneStatus) {
    return `运行 ${command("slice review")}, 按输出派验收子代理.`;
  }
  if (isBuiltInSession(slice)) {
    return `继续单独任务 ${slice.id}: ${inSessionBuildStep(spec)}.`;
  }
  if (slice.interactive) {
    return `继续交互式切片 ${slice.id}: 在本会话按计划逐步做, 需要用户操作时直接说, 每确认一条结论立即写入 ${FINDINGS_DIRECTORY}/; 做完后填写 "${resultHeading}" 段, 把 "${statusTitle}" 改成 "${spec.doneStatus}", 再运行 ${command("slice review")}.`;
  }
  return `等待实现子代理. 它以 "交回: ..." 开头交回时, 把内容原样转告用户, 用户回复后用 SendMessage 让它继续 (找不到它时运行 ${command("brief exec")} 重新派出); 它已结束而 "${statusTitle}" 还不是 "${spec.doneStatus}" 时, 请它补写 "${resultHeading}" 段.`;
}

/**
 * 切片在验收中时的下一动作.
 *
 * @param {SliceState} slice 进行中的切片.
 * @param {number} round 本轮轮次.
 * @param {ProgressFacts} facts 事实.
 * @param {SliceSpec} spec 切片文件规格.
 * @returns {string} 下一动作.
 */
function reviewingAction(slice, round, facts, spec) {
  const reviewHeading = partSpec(spec, PARTS.review).heading;
  const conclusion = sectionTitle(spec, SECTIONS.conclusion);
  const rework = sectionTitle(spec, SECTIONS.rework);
  if (facts.verdictCount === 0) {
    return `等待验收子代理; 它交回后把内容原样写入切片文件 ${slice.file} 的 "${reviewHeading}" 段 (找不到它时运行 ${command("brief review")} 重新派出).`;
  }
  if (facts.verdictProblems.length > 0) {
    return `修正切片文件的 "${reviewHeading}" 段: ${facts.verdictProblems.join(" ")}`;
  }
  const record = `把用户的原话写入 "${conclusion}"`;
  const redo = `把要补的内容写入计划的 "${rework}" 后运行 ${command("slice redo")}`;
  const register = `"${sectionTitle(spec, SECTIONS.leftovers)}" 中与完成标准有关的事先登记进 ${ISSUES_FILE}`;
  const capped = round > REDO_ROUND_LIMIT;
  const cappedNote = `已经补做了 ${round - 1} 轮, 不再默认补做`;
  if (facts.verdictClass === VERDICT_CLASSES.pass) {
    if (facts.ownedIssueIds.length > 0) {
      return `验收全部通过, 但遗留问题 ${facts.ownedIssueIds.join(", ")} 归属本切片, 还没有关闭: 能直接解决的解决后标为${ISSUE_STATUSES.resolved}; 本切片目标用不到的, 请用户决定是否标为${ISSUE_STATUSES.dropped} (处理结果写理由与用户的原话); 要改代码或实测的, ${capped ? `${cappedNote}: 请用户决定 A 标为${ISSUE_STATUSES.dropped}, B 再补一轮 (${redo})` : redo}. 关闭之前不请用户选择通过.`;
    }
    return `验收全部通过. ${register}; 归属本切片的都关闭后, 请用户决定: A 通过并提交; B 通过, 提交并推送. 用户选择后${record}, 运行 ${command("slice accept")}.`;
  }
  const narrow = narrowingStep(spec);
  if (facts.verdictClass === VERDICT_CLASSES.unverified) {
    const fallback = capped
      ? `${cappedNote}: 请用户决定 A 收窄 (${narrow}); B 再补一轮 (${redo})`
      : `请用户决定 A 补做 (${redo}); B 没验证的部分是切片目标用不到的, 收窄 (${narrow})`;
    return `有标准未验证. 用户已经亲手确认过的 (证据以 "${spec.userEvidencePrefix}" 开头, 或用户按 "${sectionTitle(spec, SECTIONS.manual)}" 做完并说了结果), 把结论改成 "${spec.verdicts.confirmed}", 证据写用户的原话与日期, 再运行 ${command("status")}, 不让用户重新选择. 还没有确认的, 把步骤给用户请他验证; 用户验证不了的, ${fallback}. 未验证的标准不能通过.`;
  }
  if (slice.skeleton) {
    return `有标准不通过, 这是最小骨架, 只能补做: 向用户说明后${redo}.`;
  }
  return capped
    ? `有标准不通过, ${cappedNote}: 请用户决定 A 没通过的部分是切片目标用不到的, 收窄 (${narrow}); B 再补一轮 (${redo}); C 放弃这个切片 (运行 ${command("slice drop")}).`
    : `有标准不通过, 请用户决定: A 补做 (${redo}); B 放弃这个切片 (运行 ${command("slice drop")}); 没通过的部分是切片目标用不到的, 也可以收窄 (${narrow}).`;
}
