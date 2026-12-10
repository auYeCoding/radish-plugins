/**
 * @file 规则文件测试: SKILL.md 的 frontmatter, 参考文件表与实际文件一致, 文本只用
 * ASCII 标点.
 */

import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { SKILL_DIRECTORY } from "./helpers.mjs";

/**
 * `description` 的长度上限 (字符), 见仓库 MAINTAINING.md 的设计约定.
 * @type {number}
 */
const DESCRIPTION_LIMIT = 1024;

/**
 * 不允许出现的全角标点.
 * @type {RegExp}
 */
const FULL_WIDTH_PUNCTUATION = /[，。；：？！（）【】「」“”‘’、—]/u;

/**
 * 读取技能目录中的文件.
 *
 * @param {...string} segments 相对于技能目录的路径段.
 * @returns {string} 文件全文.
 */
function readSkillFile(...segments) {
  return readFileSync(path.join(SKILL_DIRECTORY, ...segments), "utf8");
}

/**
 * 列出技能目录下某个子目录中的文件, 返回相对于技能目录的路径.
 *
 * @param {string} directory 子目录名.
 * @returns {string[]} 相对路径, 正斜杠分隔.
 */
function listSkillFiles(directory) {
  return readdirSync(path.join(SKILL_DIRECTORY, directory)).map(
    (name) => `${directory}/${name}`,
  );
}

test("规则: 只能显式调用, description 不超过上限", () => {
  const skill = readSkillFile("SKILL.md");
  const frontmatter = skill.split("---")[1];
  assert.match(frontmatter, /^name: frontend-skeleton$/mu);
  assert.match(frontmatter, /^disable-model-invocation: true$/mu);
  assert.doesNotMatch(frontmatter, /^allowed-tools:/mu);
  const description = /^description: (.+)$/mu.exec(frontmatter)?.[1] ?? "";
  assert.ok(description.length > 0);
  assert.ok(
    description.length <= DESCRIPTION_LIMIT,
    String(description.length),
  );
});

test("规则: 参考文件表列出了 references 与 assets 中的每个文件, 且没有多列", () => {
  const skill = readSkillFile("SKILL.md");
  const listed = [...skill.matchAll(/^\| `((?:references|assets)\/[^`]+)`/gmu)]
    .map((match) => match[1])
    .sort();
  const actual = [
    ...listSkillFiles("references"),
    ...listSkillFiles("assets"),
  ].sort();
  assert.deepEqual(listed, actual);
});

test("规则: 技能中的文本只用 ASCII 标点", () => {
  for (const file of [
    "SKILL.md",
    ...listSkillFiles("references"),
    ...listSkillFiles("assets"),
  ]) {
    const text = readSkillFile(file);
    assert.doesNotMatch(text, FULL_WIDTH_PUNCTUATION, file);
  }
});
