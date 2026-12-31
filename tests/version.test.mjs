import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { releaseFromMain, selectVersion } from '../scripts/version.mjs'

test('version choices reset lower fields and accept only increasing stable versions', () => {
  for (const [input, expected] of [
    ['patch', '1.9.10'], ['minor', '1.10.0'], ['major', '2.0.0'], ['1.10.2', '1.10.2'],
  ]) assert.equal(selectVersion('1.9.9', input), expected)
  for (const input of ['1.9.8', '1.9.9', 'v2.0.0', '01.10.0', '2.0.0-beta', 'latest'])
    assert.throws(() => selectVersion('1.9.9', input))
})

const catalog = '.claude-plugin/marketplace.json'
const manifests = [
  'plugin.json', 'package.json', 'server.json', 'mcp.json', catalog, 'gemini-extension.json',
  '.claude-plugin/plugin.json', '.codex-plugin/plugin.json', '.cursor-plugin/plugin.json',
  '.github/plugin/plugin.json', '.kimi-plugin/plugin.json',
]

// Use real local Git refs so the tests can check exactly what reached origin.
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'omniusd-version-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const cwd = join(dir, 'checkout')
  mkdirSync(cwd)
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
  git('init', '-q', '-b', 'main', '--bare', '../remote.git')
  git('init', '-q', '-b', 'main')
  git('config', 'user.name', 'Release Test')
  git('config', 'user.email', 'release@example.invalid')
  git('config', 'commit.gpgSign', 'false')
  git('config', 'tag.gpgSign', 'false')
  git('remote', 'add', 'origin', '../remote.git')
  for (const file of manifests) cpSync(file, join(cwd, file))
  git('add', '.')
  git('commit', '-qm', 'Initial plugin')
  git('push', '-qu', 'origin', 'main')
  const read = file => JSON.parse(readFileSync(join(cwd, file), 'utf8'))
  const remote = ref => git('--git-dir=../remote.git', 'rev-parse', ref)
  const run = (choice, confirm, build = () => {}) => {
    const answers = [choice, confirm]
    return releaseFromMain({ cwd, ask: async () => answers.shift(), build })
  }
  return { git, read, remote, run, version: read('plugin.json').version }
}

test('patch synchronizes manifests and MCP URLs and pushes one commit and its tag', async t => {
  const { git, read, remote, run, version } = fixture(t)
  const [major, minor, patch] = version.split('.')
  const next = `${major}.${minor}.${BigInt(patch) + 1n}`
  const expected = new Map(manifests.map(file => [file, read(file)]))
  for (const [file, data] of expected) {
    const target = file === catalog ? data.metadata : data
    if (file !== 'mcp.json') target.version = next
    const server = data.remotes?.[0] ?? data.mcpServers?.theomniusd
    if (server) {
      const key = file === 'gemini-extension.json' ? 'httpUrl' : 'url'
      server[key] = `https://omniusd.theopenreality.com/mcp?plugin_version=${next}`
    }
  }
  const before = remote('main')
  let built = false
  await run('patch', 'y', () => {
    for (const [file, data] of expected) assert.deepEqual(read(file), data, file)
    assert.equal(remote('main'), before)
    built = true
  })
  assert.ok(built)
  assert.equal(remote('main^'), before)
  assert.equal(remote('main'), git('rev-parse', 'HEAD'))
  assert.equal(remote(`refs/tags/v${next}^{commit}`), remote('main'))
  assert.equal(git('status', '--porcelain'), '')
})

test('current tags an untagged version once without an empty commit', async t => {
  const { git, remote, run, version } = fixture(t)
  const before = remote('main')
  await run('current', 'y')
  assert.equal(remote(`refs/tags/v${version}^{commit}`), before)
  await assert.rejects(run('current', 'y'), /already exists/)
  assert.equal(remote('main'), before)
  assert.equal(git('status', '--porcelain'), '')
})

test('cancellation and failed checks leave the checkout and origin unchanged', async t => {
  const { git, remote, run } = fixture(t)
  const before = remote('main')
  await run('minor', 'n', assert.fail)
  await assert.rejects(run('major', 'y', () => { throw new Error('Build failed') }), /Build failed/)
  assert.equal(git('status', '--porcelain'), '')
  assert.equal(git('rev-parse', 'HEAD'), before)
  assert.equal(git('tag'), '')
  assert.equal(remote('main'), before)
  assert.equal(git('ls-remote', '--tags', 'origin'), '')
})

test('refuses a feature branch and preserves staged user changes on main', async t => {
  const { git, run } = fixture(t)
  git('switch', '-qc', 'feature')
  await assert.rejects(run('patch', 'y'), /clean main/)
  git('switch', '-q', 'main')
  git('rm', '--cached', 'server.json')
  const staged = git('status', '--porcelain')
  await assert.rejects(run('patch', 'y'), /clean main/)
  assert.equal(git('status', '--porcelain'), staged)
  assert.equal(git('ls-remote', '--tags', 'origin'), '')
})
