/**
 * @file 端到端流程测试: 在临时仓库中用命令行与 hook 走完切片循环, 覆盖骨架,
 * 补做, 交互式切片, 里程复查与收尾, 以及不立项的单独任务.
 */

import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import {
  DEFAULT_SETTINGS,
  createTemporaryRepository,
  fillSections,
  initializeProject,
  startProject,
  writeDraft,
  writeTranscript,
} from "./helpers.mjs";

/**
 * 改代码的切片填好的计划段.
 * @type {Readonly<Record<string, string>>}
 */
const BUILD_PLAN = Object.freeze({
  目标: "从命令行运行入口能看到一行输出.",
  完成标准: "1. 运行 node src/main.js 输出 ok.",
  明确不做: "无",
  需要决定: "无",
  模块安排: [
    "| 文件 | 模块 | 层 | 说明 |",
    "| --- | --- | --- | --- |",
    "| src/main.js | src | 表现 | 入口 |",
    "",
    "- 唯一定义: 无",
    "- 复用: 无",
  ].join("\n"),
  工作假设: "入口文件是 src/main.js.",
});

/**
 * 只产出结论的切片填好的计划段.
 * @type {Readonly<Record<string, string>>}
 */
const FINDINGS_PLAN = Object.freeze({
  目标: "查清导出文件的格式.",
  完成标准: "1. 写明每个字段的含义与依据.",
  明确不做: "无",
  需要决定: "无",
  结论位置: ".navigator/findings/format.md",
  工作假设: "格式在样例文件中能看出来.",
});

/**
 * 改代码的切片填好的执行结果段.
 * @type {Readonly<Record<string, string>>}
 */
const BUILD_RESULT = Object.freeze({
  执行状态: "完成",
  改动清单: "- 新增 src/main.js",
  接线证据: "- src/main.js:1 入口直接输出.",
  修正: [
    "| 计划原文 | 实际情况 | 证据位置 | 处理办法 |",
    "| --- | --- | --- | --- |",
    "| 无 | 无 | 无 | 无 |",
  ].join("\n"),
  待定标准: "无",
  自测记录: "- node src/main.js 输出 ok.",
  中途记录: "无",
});

/**
 * 只产出结论的切片填好的执行结果段.
 * @type {Readonly<Record<string, string>>}
 */
const FINDINGS_RESULT = Object.freeze({
  执行状态: "完成",
  改动清单: "- 新增 .navigator/findings/format.md",
  修正: BUILD_RESULT.修正,
  待定标准: "无",
  自测记录: "无",
  中途记录: "无",
});

/**
 * 生成验收段中除标准核对之外的内容.
 *
 * @param {boolean} isBuild 是否为改代码的切片.
 * @returns {Record<string, string>} 小节标题到内容的映射.
 */
function reviewRest(isBuild) {
  return {
    ...(isBuild ? { 接线核对: "已接线.", 结构核对: "没有问题." } : {}),
    范围核对: "与改动清单一致.",
    修正核对: "无",
    遗留核对: "无",
    人工验收: "无",
  };
}

/**
 * 写入遗留问题表.
 *
 * @param {string} root 仓库根目录.
 * @param {readonly (readonly string[])[]} rows 各行的单元格: 编号, 问题, 发现于, 归属切片, 状态, 处理结果.
 * @returns {void}
 */
function writeIssues(root, rows) {
  writeFileSync(
    path.join(root, ".navigator/issues.md"),
    [
      "# 遗留问题",
      "",
      "| 编号 | 问题 | 发现于 | 归属切片 | 状态 | 处理结果 |",
      "| --- | --- | --- | --- | --- | --- |",
      ...rows.map((cells) => `| ${cells.join(" | ")} |`),
      "",
    ].join("\n"),
    "utf8",
  );
}

/**
 * 生成标准核对表.
 *
 * @param {string} verdict 结论.
 * @returns {string} 表格全文.
 */
function verdictTable(verdict) {
  return [
    "| 标准 | 结论 | 证据 |",
    "| --- | --- | --- |",
    `| 1 | ${verdict} | src/main.js:1 |`,
  ].join("\n");
}

/**
 * 从命令输出中取出某一行的内容.
 *
 * @param {string} output 命令输出.
 * @param {string} key 行首的键.
 * @returns {string} 键之后的内容.
 */
function line(output, key) {
  return (
    output
      .split("\n")
      .find((entry) => entry.startsWith(`- ${key}: `))
      ?.slice(key.length + 4) ?? ""
  );
}

/**
 * 运行命令并确认成功.
 *
 * @param {ReturnType<typeof startProject>} runner 调用命令行的函数.
 * @param {readonly string[]} args 参数.
 * @returns {string} 标准输出.
 */
function ok(runner, args) {
  const result = runner.project(args);
  assert.equal(result.status, 0, result.stdout);
  return result.stdout;
}

/**
 * 运行命令并确认被拒绝.
 *
 * @param {ReturnType<typeof startProject>} runner 调用命令行的函数.
 * @param {readonly string[]} args 参数.
 * @returns {string} 标准输出.
 */
function refused(runner, args) {
  const result = runner.project(args);
  assert.equal(result.status, 1, result.stdout);
  return result.stdout;
}

/**
 * 把一个切片从写计划走到验收通过.
 *
 * @param {object} options 参数.
 * @param {string} options.root 仓库根目录.
 * @param {ReturnType<typeof startProject>} options.runner 调用命令行的函数.
 * @param {string} options.id 切片编号.
 * @param {string} options.slug 短名.
 * @param {boolean} [options.isBuild] 是否为改代码的切片.
 * @returns {string} 切片文件的项目相对路径.
 */
function completeSlice({ root, runner, id, slug, isBuild = true }) {
  const file = `.navigator/slices/${id}-${slug}.md`;
  ok(runner, ["slice", "plan", id, "--slug", slug]);
  fillSections(root, file, isBuild ? BUILD_PLAN : FINDINGS_PLAN);
  ok(runner, ["slice", "start"]);
  fillSections(root, file, isBuild ? BUILD_RESULT : FINDINGS_RESULT);
  ok(runner, ["slice", "review"]);
  fillSections(root, file, {
    标准核对: verdictTable("通过"),
    ...reviewRest(isBuild),
    用户结论: "A, 通过并提交.",
  });
  ok(runner, ["slice", "accept"]);
  return file;
}

test("流程: 最小骨架从写计划到用户确认后通过, 未验证的标准不能通过", () => {
  const { root, cleanup } = createTemporaryRepository();
  try {
    const runner = startProject(root);
    const file = ".navigator/slices/0001-skeleton.md";
    assert.match(
      line(ok(runner, ["status"]), "下一动作"),
      /slice plan 0001 --slug/u,
    );
    assert.match(
      refused(runner, ["slice", "plan", "0002", "--slug", "csv"]),
      /最小骨架/u,
    );
    ok(runner, ["slice", "plan", "0001", "--slug", "skeleton"]);
    assert.match(readFileSync(path.join(root, file), "utf8"), /最小骨架/u);
    assert.match(refused(runner, ["slice", "start"]), /还没有填好: 目标/u);
    fillSections(root, file, BUILD_PLAN);
    assert.match(ok(runner, ["slice", "start"]), /navigator-executor/u);
    const brief = ok(runner, ["brief", "exec"]);
    assert.match(brief, /最小骨架: 是/u);
    assert.match(brief, /0001-skeleton\.md/u);
    assert.match(line(ok(runner, ["status"]), "下一动作"), /等待实现子代理/u);
    assert.match(refused(runner, ["slice", "review"]), /不能送验/u);

    fillSections(root, file, BUILD_RESULT);
    fillSections(root, file, { 工作假设: "入口文件改成了 src/index.js." });
    assert.match(refused(runner, ["slice", "review"]), /slice replan/u);
    ok(runner, ["slice", "replan"]);
    assert.match(ok(runner, ["slice", "review"]), /navigator-reviewer/u);
    const reviewBrief = ok(runner, ["brief", "review"]);
    assert.match(reviewBrief, /git diff [0-9a-f]{40} --stat/u);
    assert.match(reviewBrief, /结构核对/u);
    assert.doesNotMatch(reviewBrief, /## 筛选器检查/u);
    assert.match(line(ok(runner, ["status"]), "下一动作"), /等待验收子代理/u);

    fillSections(root, file, {
      标准核对: verdictTable("未验证"),
      ...reviewRest(true),
    });
    assert.match(reviewBrief, /证据以 "用户实测: " 开头/u);
    const unverifiedAction = line(ok(runner, ["status"]), "下一动作");
    assert.match(unverifiedAction, /未验证的标准不能通过/u);
    assert.match(unverifiedAction, /改成 "用户已确认"/u);
    assert.doesNotMatch(unverifiedAction, /接受现状|accept-unverified/u);
    assert.match(refused(runner, ["slice", "accept"]), /用户结论/u);
    fillSections(root, file, { 用户结论: "A, 通过并提交." });
    assert.match(
      refused(runner, ["slice", "accept"]),
      /未验证 的标准, 不能通过/u,
    );
    fillSections(root, file, { 标准核对: verdictTable("用户已确认") });
    assert.match(line(ok(runner, ["status"]), "下一动作"), /验收全部通过/u);
    const accepted = ok(runner, ["slice", "accept"]);
    assert.match(accepted, /commit-message/u);
    assert.match(
      line(ok(runner, ["status"]), "下一动作"),
      /slice plan 0002 --slug/u,
    );
    assert.match(
      readFileSync(path.join(root, ".navigator/roadmap.md"), "utf8"),
      /- \[x\] 0001 最小骨架/u,
    );
  } finally {
    cleanup();
  }
});

test("流程: 不通过的切片补做一轮后通过, 旧的验收归档在文件中", () => {
  const { root, cleanup } = createTemporaryRepository();
  try {
    const runner = startProject(root);
    completeSlice({ root, runner, id: "0001", slug: "skeleton" });
    const file = ".navigator/slices/0002-csv.md";
    ok(runner, ["slice", "plan", "0002", "--slug", "csv"]);
    fillSections(root, file, {
      ...BUILD_PLAN,
      需要决定: "分隔符用逗号还是制表符.",
    });
    assert.match(refused(runner, ["slice", "start"]), /--decided/u);
    ok(runner, ["slice", "start", "--decided"]);
    fillSections(root, file, BUILD_RESULT);
    ok(runner, ["slice", "review"]);
    fillSections(root, file, {
      标准核对: [
        verdictTable("不通过"),
        "| 2 | 用户已确认 | 用户实测: 分隔符正确 |",
      ].join("\n"),
      ...reviewRest(true),
      用户结论: "A, 补做.",
    });
    assert.match(line(ok(runner, ["status"]), "下一动作"), /A 补做/u);
    assert.match(refused(runner, ["slice", "accept"]), /不能通过/u);
    assert.match(refused(runner, ["slice", "redo"]), /补做/u);
    fillSections(root, file, { 补做: "把输出接到入口上." });
    assert.match(ok(runner, ["slice", "redo"]), /第 2 轮/u);

    const text = readFileSync(path.join(root, file), "utf8");
    assert.match(text, /^## 验收 \(第 1 轮\)$/mu);
    assert.match(text, /^## 验收$/mu);
    assert.match(text, /^补做中$/mu);
    assert.match(ok(runner, ["brief", "exec"]), /这是第 2 轮/u);
    assert.match(line(ok(runner, ["status"]), "下一动作"), /等待实现子代理/u);

    fillSections(root, file, { 执行状态: "完成" });
    ok(runner, ["slice", "review"]);
    const reworkBrief = ok(runner, ["brief", "review"]);
    assert.match(reworkBrief, /与 "补做"/u);
    assert.match(reworkBrief, /亲手确认或同意收窄的标准: "2" \(用户已确认\)/u);
    assert.match(reworkBrief, /"沿用第 1 轮: "/u);
    assert.doesNotMatch(reworkBrief, /"1" \(/u);
    assert.match(reworkBrief, /上一轮 "遗留核对" 已经列过的不再列/u);
    fillSections(root, file, {
      标准核对: verdictTable("通过"),
      ...reviewRest(true),
      用户结论: "A, 通过并提交.",
    });
    assert.match(line(ok(runner, ["status"]), "下一动作"), /验收全部通过/u);
    ok(runner, ["slice", "accept"]);
  } finally {
    cleanup();
  }
});

test("流程: 补做 2 轮之后不再默认补做, 用户同意收窄的标准可以通过", () => {
  const { root, cleanup } = createTemporaryRepository();
  try {
    const runner = startProject(root);
    completeSlice({ root, runner, id: "0001", slug: "skeleton" });
    const file = ".navigator/slices/0002-csv.md";
    ok(runner, ["slice", "plan", "0002", "--slug", "csv"]);
    fillSections(root, file, BUILD_PLAN);
    ok(runner, ["slice", "start"]);
    for (const round of [1, 2]) {
      fillSections(root, file, BUILD_RESULT);
      ok(runner, ["slice", "review"]);
      fillSections(root, file, {
        标准核对: verdictTable("未验证"),
        ...reviewRest(true),
      });
      const action = line(ok(runner, ["status"]), "下一动作");
      assert.match(action, /A 补做/u);
      assert.doesNotMatch(action, /不再默认补做/u);
      fillSections(root, file, { 补做: `第 ${round + 1} 轮补测.` });
      ok(runner, ["slice", "redo"]);
    }
    fillSections(root, file, BUILD_RESULT);
    ok(runner, ["slice", "review"]);
    fillSections(root, file, {
      标准核对: verdictTable("未验证"),
      ...reviewRest(true),
      用户结论: "A, 收窄后通过.",
    });
    const capped = line(ok(runner, ["status"]), "下一动作");
    assert.match(capped, /已经补做了 2 轮, 不再默认补做/u);
    assert.match(capped, /A 收窄/u);
    assert.match(capped, /"用户已收窄"/u);
    assert.match(refused(runner, ["slice", "accept"]), /收窄这条标准/u);
    fillSections(root, file, { 标准核对: verdictTable("不通过") });
    assert.match(
      line(ok(runner, ["status"]), "下一动作"),
      /不再默认补做: 请用户决定 A .*收窄.*B 再补一轮.*C 放弃/u,
    );
    fillSections(root, file, { 标准核对: verdictTable("通过") });
    writeIssues(root, [["1", "贴边发包的条件", "0002", "0002", "未解决", ""]]);
    assert.match(
      line(ok(runner, ["status"]), "下一动作"),
      /不再默认补做: 请用户决定 A 标为不处理/u,
    );
    writeIssues(root, [
      ["1", "贴边发包的条件", "0002", "0002", "不处理", "用户: 出手层用不到"],
    ]);
    fillSections(root, file, {
      标准核对: verdictTable("用户已收窄"),
    });
    assert.match(line(ok(runner, ["status"]), "下一动作"), /验收全部通过/u);
    ok(runner, ["slice", "accept"]);
  } finally {
    cleanup();
  }
});

test("流程: 交互式切片在编排会话中做, 之后里程复查与收尾", () => {
  const { root, cleanup } = createTemporaryRepository();
  try {
    const runner = startProject(root, {
      roadmap: {
        milestones: [
          {
            name: "能导出",
            goal: "导出一份报表",
            slices: [
              { name: "最小骨架" },
              { name: "查清格式", kind: "findings" },
              { name: "多余的切片" },
            ],
          },
        ],
      },
    });
    completeSlice({ root, runner, id: "0001", slug: "skeleton" });
    const file = ".navigator/slices/0002-format.md";
    ok(runner, ["slice", "plan", "0002", "--slug", "format"]);
    const skeleton = readFileSync(path.join(root, file), "utf8");
    assert.match(skeleton, /### 结论位置/u);
    assert.doesNotMatch(skeleton, /### 模块安排|### 接线证据|### 结构核对/u);
    fillSections(root, file, FINDINGS_PLAN);
    assert.match(ok(runner, ["slice", "start"]), /在本会话/u);
    assert.match(refused(runner, ["brief", "exec"]), /"交互式"/u);
    assert.match(
      line(ok(runner, ["status"]), "下一动作"),
      /继续交互式切片 0002/u,
    );
    fillSections(root, file, FINDINGS_RESULT);
    ok(runner, ["slice", "review"]);
    assert.match(
      ok(runner, ["brief", "review"]),
      /结论核对: .*完成标准用到的每条结论.*不影响任何标准的结论/u,
    );
    fillSections(root, file, {
      标准核对: verdictTable("通过"),
      ...reviewRest(false),
      用户结论: "A.",
    });
    ok(runner, ["slice", "accept"]);

    ok(runner, ["slice", "plan", "0003", "--slug", "extra"]);
    ok(runner, ["slice", "drop"]);
    assert.match(line(ok(runner, ["status"]), "下一动作"), /里程复查/u);
    assert.match(refused(runner, ["finish"]), /还没有完成/u);
    assert.match(refused(runner, ["milestone", "done", "0002"]), /0001/u);
    ok(runner, ["milestone", "done", "0001"]);
    assert.match(line(ok(runner, ["status"]), "下一动作"), /finish/u);
    assert.match(ok(runner, ["finish"]), /项目收尾/u);
    assert.match(line(ok(runner, ["status"]), "当前进展"), /已收尾/u);
    assert.match(ok(runner, ["check"]), /没有问题/u);
  } finally {
    cleanup();
  }
});

test("流程: 遗留问题没有解决时, 切片不能通过或放弃, 项目不能收尾", () => {
  const { root, cleanup } = createTemporaryRepository();
  try {
    const runner = startProject(root);
    assert.match(
      readFileSync(path.join(root, ".navigator/issues.md"), "utf8"),
      /\| 编号 \| 问题 \| 发现于 \| 归属切片 \| 状态 \| 处理结果 \|/u,
    );
    const file = ".navigator/slices/0001-skeleton.md";
    ok(runner, ["slice", "plan", "0001", "--slug", "skeleton"]);
    fillSections(root, file, BUILD_PLAN);
    ok(runner, ["slice", "start"]);
    fillSections(root, file, BUILD_RESULT);
    ok(runner, ["slice", "review"]);
    const leftoverBrief = ok(runner, ["brief", "review"]);
    assert.match(leftoverBrief, /遗留核对: 只列与本切片有关/u);
    assert.match(leftoverBrief, /另有 N 处与标准无关的未验证观察/u);
    assert.doesNotMatch(leftoverBrief, /已经列过的不再列/u);
    fillSections(root, file, {
      标准核对: verdictTable("通过"),
      ...reviewRest(true),
      用户结论: "A, 通过并提交.",
    });
    writeIssues(root, [
      ["1", "输出编码待验证", "0001", "0001", "未解决", ""],
      ["2", "导出格式待定", "0001", "0002", "未解决", ""],
    ]);
    assert.match(line(ok(runner, ["status"]), "遗留问题"), /2 条未解决/u);
    const issuesPath = path.join(root, ".navigator/issues.md");
    const tidy = readFileSync(issuesPath, "utf8");
    writeFileSync(
      issuesPath,
      `${tidy}\n| 3 | 空行之后的问题 | 0001 | 0001 | 未解决 |  |\n`,
      "utf8",
    );
    assert.match(
      line(ok(runner, ["status"]), "遗留问题"),
      /表格有问题.*1 行在表格之外/u,
    );
    assert.match(refused(runner, ["slice", "accept"]), /1 行在表格之外/u);
    writeFileSync(issuesPath, tidy, "utf8");
    assert.match(
      line(ok(runner, ["status"]), "下一动作"),
      /遗留问题 1 归属本切片/u,
    );
    assert.match(
      refused(runner, ["slice", "accept"]),
      /不能让切片 0001 通过: 1 \(输出编码待验证\)/u,
    );
    writeIssues(root, [
      ["1", "输出编码待验证", "0001", "0001", "已解决", ""],
      ["2", "导出格式待定", "0001", "0002", "未解决", ""],
    ]);
    assert.match(refused(runner, ["slice", "accept"]), /要写明 "处理结果"/u);
    writeIssues(root, [
      ["1", "输出编码待验证", "0001", "0001", "已解决", "实测为 UTF-8"],
      ["2", "导出格式待定", "0001", "0002", "未解决", ""],
    ]);
    ok(runner, ["slice", "accept"]);

    assert.match(
      ok(runner, ["slice", "plan", "0002", "--slug", "csv"]),
      /归属本切片的遗留问题: 2 \(导出格式待定\)/u,
    );
    assert.match(refused(runner, ["slice", "drop"]), /不能放弃切片 0002/u);
    writeIssues(root, [
      ["1", "输出编码待验证", "0001", "0001", "已解决", "实测为 UTF-8"],
      ["2", "导出格式待定", "0001", "0003", "未解决", ""],
    ]);
    ok(runner, ["slice", "drop"]);
    ok(runner, ["slice", "plan", "0003", "--slug", "chart"]);
    assert.match(
      refused(runner, ["slice", "drop"]),
      /不能放弃切片 0003.*标为不处理/u,
    );
    writeIssues(root, [
      ["1", "输出编码待验证", "0001", "0001", "已解决", "实测为 UTF-8"],
      ["2", "导出格式待定", "0001", "0003", "不处理", ""],
    ]);
    assert.match(refused(runner, ["slice", "drop"]), /理由与用户的原话/u);
    writeIssues(root, [
      ["1", "输出编码待验证", "0001", "0001", "已解决", "实测为 UTF-8"],
      ["2", "导出格式待定", "0001", "0003", "不处理", "用户: 只导出 CSV"],
    ]);
    ok(runner, ["slice", "drop"]);
    writeIssues(root, [
      ["1", "输出编码待验证", "0001", "0001", "已解决", "实测为 UTF-8"],
      ["2", "导出格式待定", "0001", "0003", "不处理", "用户: 只导出 CSV"],
      ["3", "表头缺单位", "里程复查", "0002", "未解决", ""],
    ]);
    assert.match(
      refused(runner, ["milestone", "done", "0001"]),
      /不能完成里程 0001: 3/u,
    );
    writeIssues(root, [
      ["1", "输出编码待验证", "0001", "0001", "已解决", "实测为 UTF-8"],
      ["2", "导出格式待定", "0001", "0003", "不处理", "用户: 只导出 CSV"],
      ["3", "表头缺单位", "里程复查", "0002", "已解决", "已在 0001 中补上"],
    ]);
    ok(runner, ["milestone", "done", "0001"]);
    assert.match(line(ok(runner, ["status"]), "遗留问题"), /没有未解决的/u);
  } finally {
    cleanup();
  }
});

test("流程: 最小骨架不能放弃, 里程完成后要为下一个里程排切片", () => {
  const { root, cleanup } = createTemporaryRepository();
  try {
    const runner = startProject(root, {
      roadmap: {
        milestones: [
          { name: "骨架", goal: "跑通", slices: [{ name: "最小骨架" }] },
          { name: "功能", goal: "加功能" },
        ],
      },
    });
    ok(runner, ["slice", "plan", "0001", "--slug", "skeleton"]);
    assert.match(refused(runner, ["slice", "drop"]), /最小骨架/u);
    fillSections(root, ".navigator/slices/0001-skeleton.md", BUILD_PLAN);
    ok(runner, ["slice", "start"]);
    fillSections(root, ".navigator/slices/0001-skeleton.md", BUILD_RESULT);
    ok(runner, ["slice", "review"]);
    fillSections(root, ".navigator/slices/0001-skeleton.md", {
      标准核对: verdictTable("不通过"),
      ...reviewRest(true),
    });
    assert.match(line(ok(runner, ["status"]), "下一动作"), /只能补做/u);
    fillSections(root, ".navigator/slices/0001-skeleton.md", {
      标准核对: verdictTable("通过"),
      用户结论: "A.",
    });
    ok(runner, ["slice", "accept"]);
    ok(runner, ["milestone", "done", "0001"]);
    assert.match(
      line(ok(runner, ["status"]), "下一动作"),
      /为里程 0002 "功能" 排出切片/u,
    );
    const draft = writeDraft(root, "next.json", {
      milestones: [
        {
          id: "0001",
          name: "骨架",
          goal: "跑通",
          slices: [{ id: "0001", name: "最小骨架" }],
        },
        {
          id: "0002",
          name: "功能",
          goal: "加功能",
          slices: [{ name: "导出" }],
        },
      ],
    });
    ok(runner, ["roadmap", "--from", draft]);
    assert.match(
      line(ok(runner, ["status"]), "下一动作"),
      /slice plan 0002 --slug/u,
    );
  } finally {
    cleanup();
  }
});

test("流程: 守卫按四条规则放行与拒绝", () => {
  const { root, cleanup } = createTemporaryRepository();
  const orchestrator = writeTranscript(root, true);
  const other = writeTranscript(root, false);
  try {
    const runner = startProject(root);
    ok(runner, ["slice", "plan", "0001", "--slug", "skeleton"]);
    const sliceFile = path.join(root, ".navigator/slices/0001-skeleton.md");
    const write = (filePath, extra) =>
      runner.hook({
        hook_event_name: "PreToolUse",
        tool_name: "Write",
        tool_input: { file_path: filePath },
        transcript_path: orchestrator.path,
        ...extra,
      }).output?.hookSpecificOutput.permissionDecision;
    const executor = {
      agent_id: "a1",
      agent_type: "waypoint:navigator-executor",
    };
    const reviewer = {
      agent_id: "a2",
      agent_type: "waypoint:navigator-reviewer",
    };
    assert.equal(write(path.join(root, "src/main.js")), "deny");
    assert.equal(write(sliceFile), undefined);
    assert.equal(write(path.join(root, ".navigator/state.json")), "deny");
    assert.equal(
      write(path.join(root, ".navigator/roadmap.md"), executor),
      "deny",
    );
    assert.equal(write(path.join(root, "src/main.js"), executor), undefined);
    assert.equal(write(sliceFile, executor), undefined);
    assert.equal(
      write(path.join(root, ".navigator/findings/a.md"), executor),
      undefined,
    );
    assert.equal(
      write(path.join(root, ".navigator/requirements.md"), executor),
      "deny",
    );
    assert.equal(write(path.join(root, "notes.md"), reviewer), "deny");
    assert.equal(
      write(path.join(root, "src/main.js"), { transcript_path: other.path }),
      undefined,
    );
    fillSections(root, ".navigator/slices/0001-skeleton.md", BUILD_PLAN);
    ok(runner, ["slice", "start"]);
    assert.equal(write(path.join(root, "src/main.js")), "deny");
    assert.equal(
      runner.hook({
        hook_event_name: "PreToolUse",
        tool_name: "Read",
        tool_input: { file_path: path.join(root, "src/main.js") },
        transcript_path: orchestrator.path,
      }).output,
      undefined,
    );
  } finally {
    orchestrator.cleanup();
    other.cleanup();
    cleanup();
  }
});

test("流程: hook 只向编排会话注入位置与下一动作", () => {
  const { root, cleanup } = createTemporaryRepository();
  const orchestrator = writeTranscript(root, true);
  const other = writeTranscript(root, false);
  try {
    const bare = { hook_event_name: "UserPromptSubmit", prompt: "继续" };
    const runner = startProject(root);
    const context = (input) =>
      runner.hook(input).output?.hookSpecificOutput.additionalContext;
    const prompted = context({ ...bare, transcript_path: orchestrator.path });
    assert.match(prompted, /位置: 里程 0001 能导出 \(0\/3\)/u);
    assert.match(prompted, /下一动作: 为切片 0001/u);
    assert.match(prompted, /遗留问题: 没有未解决的/u);
    assert.match(prompted, /只答所问/u);
    assert.doesNotMatch(prompted, /上下文已压缩/u);
    const marker = /project-navigator 编排标记 [0-9a-f]{12}/u.exec(prompted);
    assert.notEqual(marker, null);
    const continued = writeTranscript(root, false);
    try {
      writeFileSync(
        continued.path,
        `${JSON.stringify({ content: marker?.[0] })}\n`,
      );
      assert.match(
        context({ ...bare, transcript_path: continued.path }),
        /位置: /u,
      );
    } finally {
      continued.cleanup();
    }
    assert.equal(context({ ...bare, transcript_path: other.path }), undefined);
    assert.equal(
      context({ ...bare, transcript_path: orchestrator.path, agent_id: "a" }),
      undefined,
    );
    assert.match(
      context({
        hook_event_name: "SessionStart",
        source: "compact",
        transcript_path: orchestrator.path,
      }),
      /上下文已压缩.*ref skill/u,
    );
    ok(runner, ["uninstall"]);
    assert.equal(
      context({ ...bare, transcript_path: orchestrator.path }),
      undefined,
    );
  } finally {
    orchestrator.cleanup();
    other.cleanup();
    cleanup();
  }
});

test("流程: 用筛选器分模块的项目, 验收提示词带筛选器检查的结果", () => {
  const { root, cleanup } = createTemporaryRepository();
  try {
    const runner = startProject(root, {
      settings: { ...DEFAULT_SETTINGS, organization: "filters" },
    });
    const file = ".navigator/slices/0001-skeleton.md";
    ok(runner, ["slice", "plan", "0001", "--slug", "skeleton"]);
    fillSections(root, file, BUILD_PLAN);
    ok(runner, ["slice", "start"]);
    mkdirSync(path.join(root, "core"), { recursive: true });
    writeFileSync(path.join(root, "core/a.cpp"), "", "utf8");
    writeFileSync(path.join(root, "b.cpp"), "", "utf8");
    writeFileSync(
      path.join(root, "app.vcxproj"),
      '<Project><ItemGroup><ClCompile Include="core\\a.cpp" /><ClCompile Include="b.cpp" /></ItemGroup></Project>',
      "utf8",
    );
    writeFileSync(
      path.join(root, "app.vcxproj.filters"),
      '<Project><ItemGroup><ClCompile Include="b.cpp"><Filter>Core</Filter></ClCompile></ItemGroup></Project>',
      "utf8",
    );
    fillSections(root, file, BUILD_RESULT);
    ok(runner, ["slice", "review"]);
    const brief = ok(runner, ["brief", "review"]);
    assert.match(brief, /## 筛选器检查/u);
    assert.match(brief, /core\\a\.cpp 没有归入任何筛选器/u);
    assert.match(brief, /core\\a\.cpp 没有平铺/u);
    assert.doesNotMatch(brief, /b\.cpp 没有/u);
    assert.match(ok(runner, ["check", "--filters"]), /2 个问题/u);
    assert.equal(
      existsSync(path.join(root, ".claude/rules/engineering.md")),
      true,
    );
  } finally {
    cleanup();
  }
});

test("流程: 不立项, 交给实现子代理的单独任务走完计划, 实现, 验收与通过, 之后等待新需求", () => {
  const { root, cleanup } = createTemporaryRepository();
  const orchestrator = writeTranscript(root, true);
  try {
    const runner = initializeProject(root);
    const draft = writeDraft(root, "task.json", {
      name: "打印问候",
      interactive: false,
    });
    const create = ["task", "new", "--slug", "greet", "--from", draft];
    assert.match(line(ok(runner, ["status"]), "下一动作"), /ref task/u);
    assert.match(refused(runner, create), /请先运行 setup/u);
    ok(runner, [
      "setup",
      "--from",
      writeDraft(root, "setup.json", DEFAULT_SETTINGS),
    ]);
    assert.match(
      refused(runner, ["task", "new", "--from", draft]),
      /--slug <短名>/u,
    );
    const file = ".navigator/slices/0001-greet.md";
    assert.match(
      ok(runner, create),
      /已建切片文件 \.navigator\/slices\/0001-greet\.md/u,
    );
    assert.match(
      readFileSync(path.join(root, file), "utf8"),
      /单独任务; 种类: 改代码/u,
    );
    assert.match(refused(runner, create), /单独任务 0001 还在进行/u);
    const planned = ok(runner, ["status"]);
    assert.match(
      line(planned, "当前进展"),
      /^阶段 立项 > 单独任务 0001 打印问候 \[计划中, 第 1 轮\]$/u,
    );
    assert.match(line(planned, "下一动作"), /0001-greet\.md/u);

    fillSections(root, file, BUILD_PLAN);
    ok(runner, ["slice", "start"]);
    assert.match(ok(runner, ["brief", "exec"]), /0001-greet\.md/u);
    const executorWrite = runner.hook({
      hook_event_name: "PreToolUse",
      tool_name: "Write",
      tool_input: { file_path: path.join(root, file) },
      transcript_path: orchestrator.path,
      agent_id: "a1",
      agent_type: "waypoint:navigator-executor",
    }).output;
    assert.equal(executorWrite, undefined);
    assert.equal(
      runner.hook({
        hook_event_name: "PreToolUse",
        tool_name: "Write",
        tool_input: { file_path: path.join(root, "src/main.js") },
        transcript_path: orchestrator.path,
      }).output?.hookSpecificOutput.permissionDecision,
      "deny",
    );
    fillSections(root, file, BUILD_RESULT);
    ok(runner, ["slice", "review"]);
    fillSections(root, file, {
      标准核对: verdictTable("通过"),
      ...reviewRest(true),
      用户结论: "A, 通过并提交.",
    });
    writeIssues(root, [["1", "问候语缺标点", "0001", "0001", "未解决", ""]]);
    assert.match(
      refused(runner, ["slice", "accept"]),
      /不能让切片 0001 通过: 1/u,
    );
    writeIssues(root, [
      ["1", "问候语缺标点", "0001", "0001", "已解决", "补上句号"],
    ]);
    assert.match(
      ok(runner, ["slice", "accept"]),
      /提交 "单独任务 0001 打印问候"/u,
    );
    assert.match(
      line(ok(runner, ["status"]), "下一动作"),
      /等待用户提出新需求/u,
    );
    const roadmap = readFileSync(
      path.join(root, ".navigator/roadmap.md"),
      "utf8",
    );
    assert.match(roadmap, /## 单独任务/u);
    assert.match(roadmap, /- \[x\] 0001 打印问候/u);
    assert.match(ok(runner, ["check"]), /没有问题/u);
    assert.match(
      ok(runner, [
        "task",
        "new",
        "--slug",
        "farewell",
        "--from",
        writeDraft(root, "next.json", { name: "打印告别" }),
      ]),
      /0002-farewell\.md/u,
    );
  } finally {
    orchestrator.cleanup();
    cleanup();
  }
});

test("流程: 单独任务默认由编排会话直接实现, 守卫只在实现中放行它写业务文件", () => {
  const { root, cleanup } = createTemporaryRepository();
  const orchestrator = writeTranscript(root, true);
  try {
    const runner = initializeProject(root);
    ok(runner, [
      "setup",
      "--from",
      writeDraft(root, "setup.json", DEFAULT_SETTINGS),
    ]);
    const file = ".navigator/slices/0001-greet.md";
    const source = path.join(root, "src/main.js");
    const write = (filePath) =>
      runner.hook({
        hook_event_name: "PreToolUse",
        tool_name: "Write",
        tool_input: { file_path: filePath },
        transcript_path: orchestrator.path,
      }).output?.hookSpecificOutput.permissionDecision;
    ok(runner, [
      "task",
      "new",
      "--slug",
      "greet",
      "--from",
      writeDraft(root, "task.json", { name: "打印问候" }),
    ]);
    assert.match(
      readFileSync(path.join(root, file), "utf8"),
      /单独任务; 种类: 改代码; 编排会话直接实现/u,
    );
    assert.match(
      line(ok(runner, ["status"]), "下一动作"),
      /由本会话直接实现, 开工之前不写业务文件/u,
    );
    assert.equal(write(source), "deny");

    fillSections(root, file, BUILD_PLAN);
    assert.match(
      line(ok(runner, ["slice", "start"]), "下一动作"),
      /由本会话直接实现: 先运行 `project-navigator ref executor`/u,
    );
    assert.match(refused(runner, ["brief", "exec"]), /编排会话直接实现/u);
    assert.match(
      line(ok(runner, ["status"]), "下一动作"),
      /^继续单独任务 0001: /u,
    );
    assert.equal(write(source), undefined);
    assert.equal(write(path.join(root, ".navigator/state.json")), "deny");
    assert.match(
      runner.hook({
        hook_event_name: "UserPromptSubmit",
        prompt: "继续",
        transcript_path: orchestrator.path,
      }).output?.hookSpecificOutput.additionalContext,
      /由编排会话直接实现的单独任务在实现中时例外/u,
    );

    fillSections(root, file, BUILD_RESULT);
    ok(runner, ["slice", "review"]);
    assert.equal(write(source), "deny");
    fillSections(root, file, {
      标准核对: verdictTable("不通过"),
      ...reviewRest(true),
      用户结论: "A, 补做.",
    });
    fillSections(root, file, { 补做: "补上句号." });
    assert.match(
      line(ok(runner, ["slice", "redo"]), "下一动作"),
      /在本会话按 "补做" 继续做/u,
    );
    assert.equal(write(source), undefined);
    fillSections(root, file, { 执行状态: "完成" });
    ok(runner, ["slice", "review"]);
    fillSections(root, file, {
      标准核对: verdictTable("通过"),
      ...reviewRest(true),
      用户结论: "A, 通过并提交.",
    });
    ok(runner, ["slice", "accept"]);
    assert.equal(write(source), "deny");
    assert.match(
      readFileSync(path.join(root, ".navigator/roadmap.md"), "utf8"),
      /- \[x\] 0001 打印问候 \(编排会话直接实现\)/u,
    );
  } finally {
    orchestrator.cleanup();
    cleanup();
  }
});

test("流程: 立项项目中, 骨架通过之后才能提单独任务, 任务结束后回到路线", () => {
  const { root, cleanup } = createTemporaryRepository();
  try {
    const runner = startProject(root);
    const create = [
      "task",
      "new",
      "--slug",
      "fix",
      "--from",
      writeDraft(root, "task.json", { name: "修正提示文字" }),
    ];
    assert.match(refused(runner, create), /最小骨架 \(切片 0001\)/u);
    completeSlice({ root, runner, id: "0001", slug: "skeleton" });
    assert.match(ok(runner, create), /0004-fix\.md/u);
    assert.match(
      refused(runner, ["slice", "plan", "0002", "--slug", "csv"]),
      /单独任务 0004 还在进行/u,
    );
    assert.match(
      line(ok(runner, ["status"]), "当前进展"),
      /^里程 0001 能导出 \(1\/3\) > 单独任务 0004 修正提示文字/u,
    );
    ok(runner, ["slice", "drop"]);
    assert.match(
      line(ok(runner, ["status"]), "下一动作"),
      /slice plan 0002 --slug/u,
    );
    assert.match(
      readFileSync(path.join(root, ".navigator/roadmap.md"), "utf8"),
      /- \[ \] 0004 修正提示文字 \(编排会话直接实现, 已放弃\)/u,
    );
  } finally {
    cleanup();
  }
});
