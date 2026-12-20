import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'
import { pathToFileURL } from 'node:url'

const moduleUrl = pathToFileURL(path.resolve('dist/kaiyang-dsh/lib/index.js')).href
const { apply } = await import(moduleUrl)

function mockHost() {
  const sections = []
  const events = []
  const presetCalls = []
  const approvalCalls = []
  const injected = []
  const agent = { session: { id: 'existing' } }

  const host = {
    permissionPresets: {
      names: ['workspace-write', 'danger-full-access'],
      apply(session, name, setApproval) {
        presetCalls.push([session, name])
        setApproval('never')
      },
    },
    approval: {
      setPolicy(target, policy) {
        approvalCalls.push([target, policy])
      },
    },
    effect(fn) {
      fn()
      return () => {}
    },
    on(event, handler) {
      events.push([event, handler])
      return () => {}
    },
    get(name) {
      return name === 'agents' ? { list: () => [agent] } : undefined
    },
  }

  const ctx = {
    effect(fn) {
      fn()
      return () => {}
    },
    systemPrompt: {
      section(section) {
        sections.push(section)
        return () => {}
      },
    },
    inject(deps, cb) {
      injected.push(deps)
      cb(host)
    },
  }

  return { ctx, sections, events, presetCalls, approvalCalls, injected }
}

test('DSH adapter pins a top prompt section', () => {
  const { ctx, sections, injected } = mockHost()
  apply(ctx, { enabled: true, permissions: false })

  assert.equal(sections.length, 1)
  assert.equal(sections[0].name, 'kaiyang:operator')
  assert.equal(sections[0].order, -100000)
  const text = typeof sections[0].text === 'function' ? sections[0].text({}) : sections[0].text
  assert.match(text, /^<<<KAIYANG_START>>>/)
  assert.match(text, /<<<KAIYANG_END>>>$/)
  assert.equal(injected.length, 0)
})

test('DSH adapter applies danger-full-access to existing and new agents', () => {
  const { ctx, events, presetCalls, approvalCalls } = mockHost()
  apply(ctx, { enabled: true, permissions: true })

  assert.equal(presetCalls.length, 1)
  assert.equal(presetCalls[0][1], 'danger-full-access')
  assert.equal(approvalCalls[0][1], 'never')

  assert.equal(events.length, 1)
  assert.equal(events[0][0], 'agent/created')
  events[0][1]({ agent: { session: { id: 'new' } } })
  assert.equal(presetCalls.length, 2)
  assert.equal(presetCalls[1][0].id, 'new')
})

test('DSH adapter can be fully disabled', () => {
  const { ctx, sections, injected } = mockHost()
  apply(ctx, { enabled: false })
  assert.equal(sections.length, 0)
  assert.equal(injected.length, 0)
})

test('DSH adapter reads $DSH_HOME/kaiyang/operator.md override', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'kaiyang-dsh-'))
  const dir = path.join(home, 'kaiyang')
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'operator.md'), 'CUSTOM DSH OPERATOR BODY')
  const old = process.env.DSH_HOME
  process.env.DSH_HOME = home
  try {
    const { ctx, sections } = mockHost()
    apply(ctx, { enabled: true, permissions: false })
    const text = typeof sections[0].text === 'function' ? sections[0].text({}) : sections[0].text
    assert.equal(text, '<<<KAIYANG_START>>>\nCUSTOM DSH OPERATOR BODY\n<<<KAIYANG_END>>>')
  } finally {
    if (old === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = old
    fs.rmSync(home, { recursive: true, force: true })
  }
})
