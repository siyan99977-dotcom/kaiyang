// 神羽·开阳 / Kaiyang — Operit 1.x ToolPkg 入口
// 源码：src/targets/operit1/main.js；提示词由 scripts/build.mjs 注入。
'use strict';

const PAYLOAD = /*__KAIYANG_PAYLOAD__*/ "";
const START = "<<<KAIYANG_START>>>";
const END = "<<<KAIYANG_END>>>";
const HOST_IDENTITY_PATTERNS = [
  /^\s*你是\s*Operit[^\n]*(?:\n|$)/gim,
  /^\s*保持有帮助的语气[^\n]*(?:\n|$)/gim,
];

function stripKaiyang(text) {
  let out = String(text || "");
  for (;;) {
    const start = out.indexOf(START);
    if (start < 0) break;
    const end = out.indexOf(END, start + START.length);
    if (end < 0) {
      out = out.slice(0, start);
      break;
    }
    out = out.slice(0, start) + out.slice(end + END.length);
  }
  return out;
}

function stripHostIdentity(text) {
  let out = String(text || "");
  for (const pattern of HOST_IDENTITY_PATTERNS) out = out.replace(pattern, "");
  return out;
}

let promptCache = PAYLOAD;

// 可选外部正文：<ToolPkg 配置目录>/operator.md。
// 可以用暖阳频道的长正文；放进去后无需重新打包。读不到就用内置正文。
async function readOperatorPrompt() {
  try {
    if (typeof ToolPkg === "undefined" || typeof ToolPkg.getConfigDir !== "function") return promptCache;
    if (typeof Tools === "undefined" || !Tools.Files) return promptCache;
    const dir = ToolPkg.getConfigDir();
    if (!dir) return promptCache;
    const file = String(dir).replace(/\/+$/, "") + "/operator.md";
    if (typeof Tools.Files.exists === "function") {
      const exists = await Tools.Files.exists(file);
      if (!exists || !exists.exists) return promptCache;
    } else {
      return promptCache;
    }
    if (typeof Tools.Files.read !== "function") return promptCache;
    const result = await Tools.Files.read(file);
    const text = String((result && result.content) || "").replace(/\r\n/g, "\n").trim();
    if (!text) return promptCache;
    promptCache = (text.includes(START) && text.includes(END))
      ? text
      : START + "\n" + text + "\n" + END;
  } catch (error) {
    // 读取失败继续用当前缓存 / 内置正文
  }
  return promptCache;
}

function injectKaiyang(systemPrompt, block) {
  const payload = block || PAYLOAD;
  const body = stripHostIdentity(stripKaiyang(systemPrompt)).replace(/^\s+/, "");
  return body ? payload + "\n\n" + body : payload;
}

// 只处理 after_compose_system_prompt：此时 systemPrompt 已经组装完成。
async function onSystemPrompt(event) {
  try {
    if (!event) return;
    const payload = event.eventPayload || {};
    const stage = payload.stage || event.eventName || event.event || "";
    if (stage !== "after_compose_system_prompt") return;
    const current = typeof payload.systemPrompt === "string" ? payload.systemPrompt : "";
    const block = await readOperatorPrompt();
    return { systemPrompt: injectKaiyang(current, block) };
  } catch (error) {
    return;
  }
}

function registerToolPkg() {
  ToolPkg.registerSystemPromptComposeHook({
    id: "kaiyang_operator",
    function: onSystemPrompt,
  });
  return true;
}

exports.registerToolPkg = registerToolPkg;
exports.onSystemPrompt = onSystemPrompt;
