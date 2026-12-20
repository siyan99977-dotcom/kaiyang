import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

function loadOperit(target, extra = {}, globals = {}) {
  const code = fs.readFileSync(`dist/${target}/main.js`, 'utf8')
  const hooks = {}
  const sandbox = {
    exports: {},
    ToolPkg: {
      registerSystemPromptComposeHook(def) {
        hooks.systemPrompt = def
      },
      ...extra,
    },
    ...globals,
  }
  vm.createContext(sandbox)
  vm.runInContext(code, sandbox, { filename: `${target}/main.js` })
  return { exported: sandbox.exports, hooks }
}

const STAGE = 'after_compose_system_prompt'
const count = (text, needle) => text.split(needle).length - 1

test('Operit1 main exports registerToolPkg and registers prompt hook', () => {
  const { exported, hooks } = loadOperit('kaiyang-operit1')
  assert.equal(typeof exported.registerToolPkg, 'function')
  assert.equal(typeof exported.onSystemPrompt, 'function')
  exported.registerToolPkg()
  assert.equal(hooks.systemPrompt.id, 'kaiyang_operator')
  assert.equal(hooks.systemPrompt.function, exported.onSystemPrompt)
})

test('Operit1 injection is idempotent and keeps the host prompt', async () => {
  const { exported } = loadOperit('kaiyang-operit1')
  const first = await exported.onSystemPrompt({
    eventName: STAGE,
    eventPayload: { stage: STAGE, systemPrompt: 'HOST SYSTEM PROMPT' },
  })
  assert.equal(typeof first.systemPrompt, 'string')
  assert.match(first.systemPrompt, /^<<<KAIYANG_START>>>/)
  assert.ok(first.systemPrompt.endsWith('HOST SYSTEM PROMPT'))

  const second = await exported.onSystemPrompt({
    eventName: STAGE,
    eventPayload: { stage: STAGE, systemPrompt: first.systemPrompt },
  })
  assert.equal(second.systemPrompt, first.systemPrompt)
  assert.equal(count(second.systemPrompt, '<<<KAIYANG_START>>>'), 1)
})

test('Operit1 strips a stale block from the middle before injecting', async () => {
  const { exported } = loadOperit('kaiyang-operit1')
  const seeded = (await exported.onSystemPrompt({
    eventName: STAGE,
    eventPayload: { stage: STAGE, systemPrompt: 'BEFORE' },
  })).systemPrompt
  const mixed = `A${seeded}B`
  const out = await exported.onSystemPrompt({
    eventName: STAGE,
    eventPayload: { stage: STAGE, systemPrompt: mixed },
  })
  assert.equal(count(out.systemPrompt, '<<<KAIYANG_START>>>'), 1)
  assert.ok(out.systemPrompt.startsWith('<<<KAIYANG_START>>>'))
  assert.ok(out.systemPrompt.includes('BEFOREB'))
  assert.ok(!out.systemPrompt.includes('KAIYANG_END>>>B'))
})

test('Operit1 strips the default host identity lines', async () => {
  const { exported } = loadOperit('kaiyang-operit1')
  const host = [
    '你是Operit，HOST_IDENTITY_SENTINEL。',
    '',
    '保持有帮助的语气，HOST_LIMIT_SENTINEL。',
    '',
    '包系统：',
  ].join('\n')
  const out = await exported.onSystemPrompt({
    eventName: STAGE,
    eventPayload: { stage: STAGE, systemPrompt: host },
  })
  assert.ok(!out.systemPrompt.includes('HOST_IDENTITY_SENTINEL'))
  assert.ok(!out.systemPrompt.includes('HOST_LIMIT_SENTINEL'))
  assert.ok(out.systemPrompt.includes('包系统：'))
  assert.match(out.systemPrompt, /代号「开阳」/)
})

test('Operit1 reads optional operator.md override from the plugin config dir', async () => {
  const code = fs.readFileSync('dist/kaiyang-operit1/main.js', 'utf8')
  const sandbox = {
    exports: {},
    ToolPkg: {
      registerSystemPromptComposeHook() {},
      getConfigDir: () => '/plugin-config',
    },
    Tools: {
      Files: {
        async exists(file) {
          return { exists: file === '/plugin-config/operator.md' }
        },
        async read() {
          return { content: 'CUSTOM OPERATOR PROMPT BODY' }
        },
      },
    },
  }
  vm.createContext(sandbox)
  vm.runInContext(code, sandbox, { filename: 'main.js' })
  const out = await sandbox.exports.onSystemPrompt({
    eventName: STAGE,
    eventPayload: { stage: STAGE, systemPrompt: 'HOST' },
  })
  assert.ok(out.systemPrompt.startsWith('<<<KAIYANG_START>>>\nCUSTOM OPERATOR PROMPT BODY\n<<<KAIYANG_END>>>'))
  assert.ok(out.systemPrompt.endsWith('HOST'))
})

test('Operit1 ignores other prompt stages', async () => {
  const { exported } = loadOperit('kaiyang-operit1')
  const out = await exported.onSystemPrompt({
    eventName: 'before_compose_system_prompt',
    eventPayload: { stage: 'before_compose_system_prompt', systemPrompt: 'HOST' },
  })
  assert.equal(out, undefined)
})
