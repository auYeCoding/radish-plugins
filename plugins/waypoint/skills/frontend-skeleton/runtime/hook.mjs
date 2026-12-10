/**
 * @file 插件 `PostToolUse` hook 的入口, 由插件的 `hooks/hooks.json` 以
 * `node <本文件>` 调用, 从标准输入读取事件 JSON.
 *
 * 插件的 hook 在所有项目中都会触发. 项目中没有 frontend-skeleton 的清单, 或改动的
 * 文件不在前端根下时, 本脚本立即结束. 否则用项目自己安装的 ESLint (样式文件再加
 * Stylelint) 检查这个文件, 不通过时以 `decision: "block"` 把输出反馈给 Claude, 让它
 * 在继续之前修好; 文件已经写入, 这不会撤销改动.
 *
 * 脚本出错, 工具未安装或运行超时时一律放行, 不卡住会话.
 */

import { readFileSync } from "node:fs";

import { lintEditedFile } from "./lib/check.mjs";

/**
 * 读取事件, 检查文件, 输出反馈.
 *
 * @returns {void}
 */
function main() {
  try {
    const input = JSON.parse(readFileSync(0, "utf8") || "{}");
    const feedback = lintEditedFile(input, process.env.CLAUDE_PROJECT_DIR);
    if (feedback !== undefined) {
      process.stdout.write(
        JSON.stringify({ decision: "block", reason: feedback }),
      );
    }
  } catch (error) {
    process.stderr.write(`frontend-skeleton hook: ${String(error)}\n`);
  }
}

main();
