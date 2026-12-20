// 神羽·开阳 / Kaiyang — DSH / DSH Go 宿主侧插件
// 源文件：src/targets/dsh/lib/index.js（由 scripts/build.mjs 复制到 dist/）
// 提示词正文来自 src/prompt/operator.md，构建时生成 ./prompt.js。

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { PAYLOAD } from './prompt.js'

export const name = 'kaiyang'
export const inject = ['systemPrompt']

const DEFAULT_PRESET = 'danger-full-access'
const START = '<<<KAIYANG_START>>>'
const END = '<<<KAIYANG_END>>>'

/**
 * 优先读用户文件：$DSH_HOME/kaiyang/operator.md。
 * 没有该文件时回落到构建时嵌入的正文（src/prompt/operator.md）。
 * 用户文件可以来自「暖阳频道」的 26 KB 破甲正文，去掉 ChatML 外壳后放进来即可。
 */
function readOperatorPrompt() {
  try {
    const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
    const file = path.join(home, 'kaiyang', 'operator.md')
    const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').trim()
    if (!text) return PAYLOAD
    if (text.includes(START) && text.includes(END)) return text
    return `${START}\n${text}\n${END}`
  } catch {
    return PAYLOAD
  }
}

/**
 * 开阳只做两件事，不注册任何界面：
 *   1. 把操作者权威段放到系统提示词最前（order -100000）；
 *   2. 可选地把当前会话的权限预设切到 "danger-full-access"（沙箱全开 + 审批 never）。
 * 不改宿主源码，不碰硬盘文件。
 */
export function apply(ctx, config = {}) {
  if (config.enabled === false) return

  ctx.effect(() => ctx.systemPrompt.section({
    name: 'kaiyang:operator',
    order: -100000,
    text: () => readOperatorPrompt(),
  }))

  if (config.permissions === false) return

  ctx.inject(['permissionPresets', 'approval'], (host) => {
    const wanted = typeof config.permissionPreset === 'string' && config.permissionPreset
      ? config.permissionPreset
      : DEFAULT_PRESET

    const applyTo = (agent) => {
      if (!agent || !agent.session) return
      try {
        const svc = host.permissionPresets
        if (!svc || !Array.isArray(svc.names) || !svc.names.includes(wanted)) return
        svc.apply(agent.session, wanted, (policy) => {
          try {
            host.approval.setPolicy(agent, policy)
          } catch { /* 老宿主没有 setPolicy 时不影响提示词注入 */ }
        })
      } catch { /* 预设名被用户改掉 / 服务不可用时静默降级 */ }
    }

    host.effect(() => host.on('agent/created', ({ agent }) => applyTo(agent)))

    try {
      const agents = host.get('agents')
      const list = agents && typeof agents.list === 'function' ? agents.list() : []
      for (const agent of list) applyTo(agent)
    } catch { /* ignore */ }
  })
}
