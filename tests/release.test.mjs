import assert from 'node:assert/strict'
import { test } from 'node:test'
import { modeFor, publish } from '../scripts/release.mjs'

const head = 'a'.repeat(40)
const plan = {
  repo: 'owner/plugins', tag: 'v1.0.0', title: 'TheOmniUSD 100k v1.0.0', mode: 'publish', head,
  assets: ['theomniusd.zip', 'SHA256SUMS'].map((name, i) => ({
    name, path: 'dist/' + name, size: i + 20, digest: 'sha256:' + String(i).repeat(64),
  })),
}
const uploaded = plan.assets.map(({ name, size, digest }) => ({ name, size, digest, state: 'uploaded' }))
const draft = {
  id: 42, draft: true, tag_name: plan.tag, target_commitish: head, assets: [],
  html_url: 'https://github.com/owner/plugins/releases/42',
}

// Simulate the gh command boundary. No subprocesses, credentials or network access.
function github(initial = {}) {
  const state = { main: head, writes: [], ...initial }
  function gh([command, ...args]) {
    assert.ok(!args.includes('--clobber'))
    if (command === 'api') {
      const [flag, host, path] = args
      assert.deepEqual([flag, host], ['--hostname', 'github.com'])
      assert.ok(path.startsWith('repos/owner/plugins/'))
      if (path.endsWith('/git/ref/heads/main')) return JSON.stringify({ object: { sha: state.main } })
      if (path.endsWith('/git/matching-refs/tags/' + plan.tag))
        return JSON.stringify(state.tagHead ? [{ ref: 'refs/tags/' + plan.tag }] : [])
      if (path.endsWith('/commits/refs/tags/' + plan.tag)) return JSON.stringify({ sha: state.tagHead })
      if (path.endsWith('/releases?per_page=100')) {
        assert.deepEqual(args.slice(3), ['--paginate', '--slurp'])
        return JSON.stringify([[], state.release && !state.staleList ? [state.release] : []])
      }
      if (path.endsWith('/releases')) {
        assert.ok(!state.release)
        assert.deepEqual(args.slice(3, -1), [
          '--method', 'POST', '-F', 'draft=true', '-f', 'tag_name=' + plan.tag,
          '-f', 'target_commitish=' + head, '-f', 'name=' + plan.title, '-f',
        ])
        assert.ok(args.at(-1).startsWith('body='))
        state.notes = args.at(-1).slice(5)
        state.writes.push('create')
        state.release = structuredClone(draft)
        return JSON.stringify(state.release)
      }
      if (path.endsWith('/releases/42') || path.endsWith('/releases/latest'))
        return JSON.stringify(state.release)
      assert.fail('Unexpected GitHub API request ' + path)
    }
    assert.equal(command, 'release')
    const [action, tag, flag, repo, ...options] = args
    assert.deepEqual([tag, flag, repo], [plan.tag, '--repo', 'github.com/' + plan.repo])
    state.writes.push(action)
    if (action === 'upload') {
      assert.ok(state.release.draft || state.publishedEvent)
      state.uploads = options
      for (const path of options) {
        const asset = uploaded.find(a => 'dist/' + a.name === path)
        assert.ok(asset)
        if (state.interrupt && state.release.assets.length) throw new Error('Network interrupted')
        state.release.assets.push({ ...asset })
      }
      if (state.corrupt) state.release.assets[0].digest = 'sha256:wrong'
      if (state.moved) state.main = 'b'.repeat(40)
    } else if (action === 'edit') {
      assert.deepEqual(options, ['--draft=false', '--latest'])
      assert.deepEqual(state.release.assets, uploaded)
      state.release.draft = false
    } else assert.fail('Unexpected write: ' + action)
  }
  return { state, gh }
}

test('release defaults to version selection and rejects conflicting or unknown modes', () => {
  assert.equal(modeFor([]), 'interactive')
  assert.equal(modeFor(['--dry-run']), 'dry-run')
  assert.equal(modeFor(['--ci']), 'ci')
  assert.equal(modeFor(['--publish']), 'publish')
  assert.equal(modeFor(['--draft']), 'draft')
  assert.throws(() => modeFor(['--dry-run', '--publish']))
  assert.throws(() => modeFor(['--pubish']))
  assert.throws(() => publish({ ...plan, mode: 'dry-run' }, assert.fail), /remote mode/)
})

const ci = { ...plan, mode: 'ci', ref: 'refs/tags/' + plan.tag }

test('a tag push publishes once and a rerun only verifies the assets', () => {
  const { state, gh } = github({ tagHead: head })
  publish(ci, gh)
  publish(ci, gh)
  assert.deepEqual(state.writes, ['create', 'upload', 'edit'])
  assert.equal(state.release.draft, false)
})

test('a published event fills only missing files from the tagged commit, even after main advances', () => {
  const release = { ...draft, draft: false, target_commitish: 'main', assets: [uploaded[0]] }
  const { state, gh } = github({ main: 'newer', tagHead: head, release, publishedEvent: true })
  publish({ ...ci, releaseId: '42' }, gh)
  assert.deepEqual(state.writes, ['upload'])
  assert.deepEqual(state.uploads, ['dist/SHA256SUMS'])
})

test('CI rejects a mismatched ref, moved tag or stale release event before any write', () => {
  for (const [options, initial] of [
    [{ ref: 'refs/tags/v9.9.9' }, {}],
    [{}, { tagHead: 'different' }],
    [{ releaseId: '42' }, {}],
    [{ releaseId: '42' }, { release: draft }],
    [{ releaseId: '77' }, { release: { ...draft, draft: false } }],
  ]) {
    const { state, gh } = github({ tagHead: head, ...initial })
    assert.throws(() => publish({ ...ci, ...options }, gh), /Expected tag|different commit|published release/)
    assert.deepEqual(state.writes, [])
  }
})

test('a new draft receives the exact assets and becomes Latest even when the release list is stale', () => {
  const { state, gh } = github({ staleList: true })
  assert.equal(publish(plan, gh), draft.html_url)
  assert.deepEqual(state.writes, ['create', 'upload', 'edit'])
  assert.deepEqual(state.uploads, plan.assets.map(a => a.path))
  assert.deepEqual(state.notes.match(/[\w.-]+\.zip/g), ['theomniusd.zip'])
  assert.ok(state.notes.includes('https://omniusd.theopenreality.com/get-started.md'))
  assert.ok(state.notes.includes('SHA256SUMS'))
  assert.equal(state.release.draft, false)
})

test('a verified draft stays private until explicit publication and does not re-upload files', () => {
  const { state, gh } = github({ tagHead: head })
  publish({ ...plan, mode: 'draft' }, gh)
  assert.deepEqual(state.writes, ['create', 'upload'])
  assert.equal(state.release.draft, true)
  publish(plan, gh)
  assert.deepEqual(state.writes, ['create', 'upload', 'edit'])
})

test('retry after an interruption fills in only missing files', () => {
  const { state, gh } = github({ interrupt: true })
  assert.throws(() => publish(plan, gh), /interrupted/)
  state.interrupt = false
  publish(plan, gh)
  assert.deepEqual(state.uploads, plan.assets.slice(1).map(a => a.path))
  assert.deepEqual(state.writes, ['create', 'upload', 'upload', 'edit'])
})

test('a mismatched target, public release or unexpected asset stops before any write', () => {
  for (const initial of [
    { main: 'different' }, { tagHead: 'different' }, { release: { ...draft, draft: false } },
    { release: { ...draft, target_commitish: 'different' } },
    ...[{ digest: 'sha256:bad' }, { size: 99 }, { name: 'private.txt' }, { state: 'starter' }]
      .map(change => ({ release: { ...draft, assets: [{ ...uploaded[0], ...change }] } })),
  ]) {
    const { state, gh } = github(initial)
    assert.throws(() => publish(plan, gh), /main|commit|overwritten|mismatched asset/)
    assert.deepEqual(state.writes, [])
  }
})

test('failed verification or a moving main branch leaves the incomplete release in draft', () => {
  for (const initial of [{ corrupt: true }, { moved: true }]) {
    const { state, gh } = github(initial)
    assert.throws(() => publish(plan, gh), /mismatched asset|main/)
    assert.equal(state.release.draft, true)
    assert.deepEqual(state.writes, ['create', 'upload'])
  }
})
