import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

const json = path => JSON.parse(readFileSync(path, 'utf8'))
const codex = '.agents/plugins/marketplace.json'
const claude = '.claude-plugin/marketplace.json'
const skill = 'skills/get-3d-models'
const resources = [
  'LICENSE', 'assets/icon.jpg', `${skill}/SKILL.md`,
  `${skill}/references/convert.md`, `${skill}/references/download.md`, `${skill}/references/edit.md`,
  `${skill}/scripts/edit_materials.py`, `${skill}/scripts/omniusd.mjs`,
]
const portable = ['plugin.json', 'mcp.json']
const clients = [
  '.claude-plugin/plugin.json', '.codex-plugin/plugin.json', '.cursor-plugin/plugin.json',
  '.github/plugin/plugin.json', '.kimi-plugin/plugin.json', 'gemini-extension.json',
]
const manifests = [...portable, ...clients, codex, claude, 'server.json']
const archive = 'theomniusd.zip'

test('Codex and Claude each list the root plugin once', () => {
  const plugin = json('plugin.json')
  const first = json(codex)
  const second = json(claude)
  assert.equal(first.name, second.name)
  for (const catalog of [first, second]) assert.deepEqual(catalog.plugins.map(p => p.name), [plugin.name])
  assert.equal(second.metadata.version, plugin.version)
  assert.deepEqual(first.plugins[0].source, { source: 'local', path: './' })
  assert.equal(second.plugins[0].source, './')
  assert.equal(existsSync('marketplace.json'), false)
})

test('portable and client manifests agree on the plugin version and HTTP server', () => {
  const { name, version, $schema } = json('plugin.json')
  assert.equal(name, 'theomniusd')
  assert.match(version, /^\d+\.\d+\.\d+$/)
  assert.equal(json('package.json').version, version)
  assert.equal($schema, 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json')
  const mcp = json('mcp.json')
  assert.equal(mcp.$schema, 'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json')
  const { url } = mcp.mcpServers[name]
  assert.deepEqual(mcp.mcpServers, { [name]: { type: 'streamable-http', url } })
  assert.equal(url, `https://omniusd.theopenreality.com/mcp?plugin_version=${version}`)
  for (const path of clients) {
    const manifest = json(path)
    assert.equal(manifest.name, name, path)
    assert.equal(manifest.version, version, path)
    if (path.startsWith('.kimi') || path.startsWith('.codex')) assert.equal(manifest.skills, './skills/', path)
    assert.deepEqual(Object.keys(manifest.mcpServers), [name], path)
    const server = manifest.mcpServers[name]
    assert.equal(path === 'gemini-extension.json' ? server.httpUrl : server.url, url, path)
  }
  const server = json('server.json')
  assert.equal(server.version, version)
  assert.deepEqual(server.remotes, [{ type: 'streamable-http', url }])
})

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'omniusd-plugins-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = path => join(dir, path)
  for (const path of [...resources, ...manifests, 'scripts/package.mjs', 'scripts/bundle.py', 'package.json'])
    cpSync(path, file(path))
  const run = mode => spawnSync(process.execPath, ['scripts/package.mjs', mode], { cwd: dir, encoding: 'utf8' })
  const check = mode => {
    const result = run(mode)
    assert.equal(result.status, 0, result.stderr)
  }
  return { file, run, check }
}

// Start with a working checkout, then isolate each error and restore the original file.
function invalidInput(t) {
  const { file, run, check } = fixture(t)
  check('--check')
  return (path, change) => {
    const target = file(path)
    if (change === undefined) rmSync(target)
    else if (typeof change === 'string') writeFileSync(target, change)
    else {
      const data = json(target)
      change(data)
      writeFileSync(target, JSON.stringify(data))
    }
    const before = existsSync(target) ? readFileSync(target) : undefined
    for (const mode of ['--check', '--bundle']) {
      const result = run(mode)
      assert.equal(result.status, 1, `${mode} should reject ${path}`)
      if (before) assert.deepEqual(readFileSync(target), before, path)
      else assert.equal(existsSync(target), false, path)
      assert.equal(existsSync(file('dist')), false)
    }
    cpSync(path, target)
  }
}

test('missing manifests, malformed JSON and missing resources fail without repairs', t => {
  const reject = invalidInput(t)
  for (const path of [...manifests, 'assets/icon.jpg', `${skill}/scripts/edit_materials.py`]) reject(path)
  reject('plugin.json', '{')
  reject('mcp.json', '{}')
})

test('both indexes must point to the root and contain exactly one matching plugin', t => {
  const reject = invalidInput(t)
  reject(codex, data => { data.plugins[0].source.path = '../outside' })
  reject(claude, data => { data.plugins[0].source = './plugins/theomniusd' })
  reject(codex, data => { data.plugins.push(data.plugins[0]) })
  reject(claude, data => { data.plugins = [] })
  reject(claude, data => { data.plugins[0].name = 'other-plugin' })
  reject(claude, data => { data.plugins[0].mcpServers = json('.claude-plugin/plugin.json').mcpServers })
  reject(claude, data => { data.metadata.version = '0.0.0' })
})

test('invalid versions and inconsistent MCP transports or endpoints fail validation', t => {
  const reject = invalidInput(t)
  reject('plugin.json', data => { data.version = 'latest' })
  reject('.claude-plugin/plugin.json', data => { data.version = '9.9.9' })
  reject('server.json', data => { data.version = '0.0.0' })
  reject('server.json', data => { data.remotes[0].url = 'https://example.org/wrong' })
  reject('mcp.json', data => { data.mcpServers.theomniusd.type = 'http' })
  reject('mcp.json', data => { data.mcpServers.theomniusd.url = 'https://omniusd.theopenreality.com/mcp' })
  reject('mcp.json', data => { data.mcpServers.theomniusd.url = 'https://user:pw@example.org/mcp' })
  reject('gemini-extension.json', data => { data.mcpServers.theomniusd.httpUrl = 'https://example.org/wrong' })
  reject('.claude-plugin/plugin.json', data => { data.mcpServers.theomniusd.url = 'https://example.org/wrong' })
})

test('unlisted skill folders and inconsistent client overlays are rejected', t => {
  const reject = invalidInput(t)
  reject('.kimi-plugin/plugin.json', data => { data.skills = '../skills/' })
  reject('.codex-plugin/plugin.json', data => { data.interface.displayName = 'Conflicting name' })
  const { file, run } = fixture(t)
  mkdirSync(file('skills/extra'))
  for (const mode of ['--check', '--bundle']) assert.equal(run(mode).status, 1)
})

test('linked inputs and their parent directories are rejected', { skip: process.platform === 'win32' }, t => {
  const { file, run, check } = fixture(t)
  check('--check')
  for (const path of [codex, 'mcp.json', `${skill}/scripts`]) {
    const original = file(path)
    const moved = file('linked-source')
    renameSync(original, moved)
    symlinkSync(moved, original)
    for (const mode of ['--check', '--bundle']) assert.equal(run(mode).status, 1, path)
    unlinkSync(original)
    renameSync(moved, original)
  }
})

test('a symlink cannot redirect archive output', { skip: process.platform === 'win32' }, t => {
  const { file, run } = fixture(t)
  mkdirSync(file('dist'))
  symlinkSync(file('LICENSE'), file(`dist/${archive}`))
  assert.equal(run('--bundle').status, 1)
  assert.deepEqual(readFileSync(file('LICENSE')), readFileSync('LICENSE'))
})

function unpack(file) {
  const out = file('unpacked')
  const expected = [...portable, ...resources].sort()
  const result = spawnSync('python3', ['-c', [
    'import json, sys, zipfile',
    'with zipfile.ZipFile(sys.argv[1]) as z:',
    '    print(json.dumps(sorted(z.namelist())))',
    '    z.extractall(sys.argv[2])',
  ].join('\n'), file(`dist/${archive}`), out], { encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(JSON.parse(result.stdout), expected)
  let total = 0
  for (const path of expected) {
    const bytes = readFileSync(join(out, path))
    assert.deepEqual(bytes, readFileSync(file(path)), path)
    assert.ok(bytes.length <= 2 * 1024 ** 2)
    total += bytes.length
  }
  assert.ok(expected.length <= 1024 && total <= 16 * 1024 ** 2)
  return out
}

test('bundle writes one reproducible Agent Plugins ZIP and its checksum without changing manifests', t => {
  if (spawnSync('python3', ['--version']).error?.code === 'ENOENT') return t.skip('Python 3 required')
  const { file, check } = fixture(t)
  const originals = new Map()
  for (const path of manifests) {
    // Distinct whitespace exposes rewriting even when the JSON values are unchanged.
    const content = JSON.stringify(json(file(path))) + '\r\n'
    originals.set(path, content)
    writeFileSync(file(path), content)
  }
  writeFileSync(file('.env'), 'private')
  writeFileSync(file(`${skill}/references/backup.md`), 'local draft')
  mkdirSync(file('.git'))
  writeFileSync(file('.git/config'), 'private')
  check('--check')
  assert.equal(existsSync(file('dist')), false)
  check('--bundle')
  const dist = name => readFileSync(file(`dist/${name}`))
  assert.deepEqual(readdirSync(file('dist')).sort(), ['SHA256SUMS', archive])
  const first = dist(archive)
  const checksum = `${createHash('sha256').update(first).digest('hex')}  ${archive}\n`
  assert.equal(dist('SHA256SUMS').toString(), checksum)
  check('--bundle')
  assert.deepEqual(dist(archive), first)
  assert.equal(dist('SHA256SUMS').toString(), checksum)
  const out = unpack(file)
  const helper = spawnSync(process.execPath, ['scripts/omniusd.mjs', '--help'],
    { cwd: join(out, skill), encoding: 'utf8' })
  assert.equal(helper.status, 0, helper.stderr)
  assert.match(helper.stdout, /preview/)
  for (const [path, content] of originals) assert.equal(readFileSync(file(path), 'utf8'), content, path)
  assert.equal(existsSync(file('marketplace.json')), false)
})
