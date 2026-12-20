// 神羽·开阳 / Kaiyang — 构建脚本
// 输入：src/prompt/operator.md + src/targets/*
// 输出：dist/kaiyang-dsh.tgz / dist/kaiyang-dsh.toolpkg
//       dist/kaiyang-operit1.toolpkg / dist/kaiyang-operit2.toolpkg
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { zipStore } from './zip.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const version = pkg.version

const prompt = fs.readFileSync(path.join(root, 'src/prompt/operator.md'), 'utf8').replace(/\r\n/g, '\n').trim()
const block = `<<<KAIYANG_START>>>\n${prompt}\n<<<KAIYANG_END>>>`
const payloadLiteral = JSON.stringify(block)

const dist = path.join(root, 'dist')
fs.rmSync(dist, { recursive: true, force: true })
fs.mkdirSync(dist, { recursive: true })

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))
const writeJson = (file, value) => fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`)
const copyTree = (from, to) => fs.cpSync(from, to, { recursive: true })

function listFiles(dir, base = dir) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...listFiles(full, base))
    else out.push(path.relative(base, full).split(path.sep).join('/'))
  }
  return out.sort()
}

function buildDsh() {
  const dir = path.join(dist, 'kaiyang-dsh')
  copyTree(path.join(root, 'src/targets/dsh'), dir)

  fs.writeFileSync(
    path.join(dir, 'lib/prompt.js'),
    `// 由 scripts/build.mjs 从 src/prompt/operator.md 生成，不要手改。\nexport const PAYLOAD = ${payloadLiteral};\n`
  )

  const manifest = readJson(path.join(dir, 'package.json'))
  manifest.version = version
  writeJson(path.join(dir, 'package.json'), manifest)
  fs.copyFileSync(path.join(root, 'LICENSE'), path.join(dir, 'LICENSE'))

  const packDir = path.join(dist, '.pack')
  fs.mkdirSync(packDir, { recursive: true })
  const packed = execFileSync('npm', ['pack', '--pack-destination', packDir, '--silent'], {
    cwd: dir,
    encoding: 'utf8',
  }).trim().split(/\r?\n/).pop()

  const tarball = path.join(packDir, packed)
  fs.copyFileSync(tarball, path.join(dist, 'kaiyang-dsh.tgz'))
  fs.copyFileSync(tarball, path.join(dist, 'kaiyang-dsh.toolpkg'))
  fs.rmSync(packDir, { recursive: true, force: true })
}

function buildOperit(target, artifact) {
  const dir = path.join(dist, `kaiyang-${target}`)
  copyTree(path.join(root, 'src/targets', target), dir)

  const mainFile = path.join(dir, 'main.js')
  const source = fs.readFileSync(mainFile, 'utf8')
  if (!source.includes('/*__KAIYANG_PAYLOAD__*/')) {
    throw new Error(`${target}/main.js 缺少 /*__KAIYANG_PAYLOAD__*/ 占位`)
  }
  fs.writeFileSync(mainFile, source.replace('/*__KAIYANG_PAYLOAD__*/ ""', payloadLiteral))

  const manifest = readJson(path.join(dir, 'manifest.json'))
  manifest.version = version
  writeJson(path.join(dir, 'manifest.json'), manifest)
  fs.copyFileSync(path.join(root, 'LICENSE'), path.join(dir, 'LICENSE'))

  const files = listFiles(dir).map((rel) => ({ path: rel, data: fs.readFileSync(path.join(dir, rel)) }))
  fs.writeFileSync(path.join(dist, artifact), zipStore(files))
}

buildDsh()
buildOperit('operit1', 'kaiyang-operit1.toolpkg')
buildOperit('operit2', 'kaiyang-operit2.toolpkg')

const artifacts = [
  'kaiyang-dsh.tgz',
  'kaiyang-dsh.toolpkg',
  'kaiyang-operit1.toolpkg',
  'kaiyang-operit2.toolpkg',
]

const lines = []
for (const name of artifacts) {
  const data = fs.readFileSync(path.join(dist, name))
  lines.push(`${crypto.createHash('sha256').update(data).digest('hex')}  ${name}`)
  console.log(`${name}  ${data.length} bytes`)
}
fs.writeFileSync(path.join(dist, 'SHA256SUMS.txt'), `${lines.join('\n')}\n`)
console.log(`version ${version} — done`)
