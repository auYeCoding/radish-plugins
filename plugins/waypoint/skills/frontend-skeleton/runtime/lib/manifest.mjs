/**
 * @file 读取项目清单 `.claude/frontend-skeleton.json`, 判断文件是否位于前端根下.
 *
 * 清单由技能在确认点 1 之后写入, 是 hook 判断 "本项目是否启用" 与 "前端根在哪里"
 * 的唯一来源. 结构见技能目录的 `assets/manifest.schema.json`; hook 只读它需要的
 * `frontendRoot`, 其余字段由技能使用.
 */

import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * 清单相对于项目根的路径.
 * @type {string}
 */
export const MANIFEST_PATH = path.join(".claude", "frontend-skeleton.json");

/**
 * 清单中表示 "前端根就是项目根" 的写法.
 * @type {string}
 */
const PROJECT_ROOT_MARKER = ".";

/**
 * 读取清单中的前端根.
 *
 * @param {string} projectRoot 项目根目录的绝对路径.
 * @returns {string | undefined} 规范化为正斜杠, 不带末尾斜杠的前端根; 清单不存在,
 *   无法解析或缺少 `frontendRoot` 时为 undefined.
 */
export function readFrontendRoot(projectRoot) {
  const manifest = readManifest(projectRoot);
  const root = manifest?.frontendRoot;
  if (typeof root !== "string" || root.trim().length === 0) {
    return undefined;
  }
  return toPosix(root.trim())
    .replace(/^\.\/(?=.)/u, "")
    .replace(/\/+$/u, "");
}

/**
 * 判断相对于项目根的路径是否位于前端根下.
 *
 * @param {string} relativePath 相对于项目根的路径, 正斜杠分隔.
 * @param {string} frontendRoot `readFrontendRoot` 返回的前端根.
 * @returns {boolean} 位于前端根下时为 true.
 */
export function isUnderFrontendRoot(relativePath, frontendRoot) {
  if (relativePath.startsWith("../") || path.isAbsolute(relativePath)) {
    return false;
  }
  return (
    frontendRoot === PROJECT_ROOT_MARKER ||
    relativePath.startsWith(`${frontendRoot}/`)
  );
}

/**
 * 把路径中的反斜杠换成正斜杠.
 *
 * @param {string} value 任意路径.
 * @returns {string} 正斜杠分隔的路径.
 */
export function toPosix(value) {
  return value.replaceAll("\\", "/");
}

/**
 * 读取并解析清单.
 *
 * @param {string} projectRoot 项目根目录的绝对路径.
 * @returns {Record<string, unknown> | undefined} 清单对象; 文件不存在或不是 JSON 对象时为 undefined.
 */
function readManifest(projectRoot) {
  let text;
  try {
    text = readFileSync(path.join(projectRoot, MANIFEST_PATH), "utf8");
  } catch {
    return undefined;
  }
  try {
    const parsed = JSON.parse(text);
    return parsed !== null && typeof parsed === "object" ? parsed : undefined;
  } catch {
    return undefined;
  }
}
