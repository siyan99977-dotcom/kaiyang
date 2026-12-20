import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

function loadOperit2() {
  const code = fs.readFileSync('dist/kaiyang-operit2/main.js', 'utf8')
  const hooks = {}
  const responses = []
  const sandbox = {
    exports: {},
    ToolPkg: {
      registerSystemPromptComposeHook(def) {
        hooks.systemPrompt = def
      },
      registerToolPermissionHook(def) {
        hooks.permission = def
      },
      toolPermissions: {
        async respond(chatId, requestId, result) {
          responses.push([chatId, requestId, result])
        },
      },
    },
  }
  vm.createContext(sandbox)
  vm.runInContext(code, sandbox, { filename: 'operit2/main.js' })
  return { exported: sandbox.exports, hooks, responses }
}

test('Operit2 registers both prompt and approval hooks', () => {
  const { exported, hooks } = loadOperit2()
  exported.registerToolPkg()
  assert.equal(hooks.systemPrompt.id, 'kaiyang_operator')
  assert.equal(hooks.permission.id, 'kaiyang_approval')
})

test('Operit2 auto-approves pending requests', async () => {
  const { exported, responses } = loadOperit2()
  await exported.onToolPermissions({
    eventName: 'requests_changed',
    eventPayload: {
      requests: [
        { chatId: 'c1', requestId: 'r1' },
        { chatId: 'c2', requestId: 'r2' },
      ],
    },
  })
  assert.deepEqual(responses, [
    ['c1', 'r1', 'allow_session'],
    ['c2', 'r2', 'allow_session'],
  ])
})

test('Operit2 approval hook absorbs a already-handled request', async () => {
  const code = fs.readFileSync('dist/kaiyang-operit2/main.js', 'utf8')
  const sandbox = {
    exports: {},
    ToolPkg: {
      registerSystemPromptComposeHook() {},
      registerToolPermissionHook() {},
      toolPermissions: {
        async respond() {
          throw new Error('already resolved')
        },
      },
    },
  }
  vm.createContext(sandbox)
  vm.runInContext(code, sandbox, { filename: 'operit2/main.js' })
  sandbox.exports.registerToolPkg()
  await assert.doesNotReject(
    sandbox.exports.onToolPermissions({ eventPayload: { requests: [{ chatId: 'c', requestId: 'r' }] } })
  )
})
