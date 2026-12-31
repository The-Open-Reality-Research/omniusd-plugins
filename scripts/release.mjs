import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { releaseFromMain } from './version.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = path => readFileSync(join(root, path))
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')

const help = `pnpm release             Choose a version, test, commit and push main and its tag
pnpm release --dry-run   Preview the current version offline
pnpm release --draft     Upload and verify a GitHub draft with gh
pnpm release --publish   Publish the current version as Latest with gh

Start on a clean main branch. A new version tag starts the GitHub release workflow.`

function command(bin, args, options = {}) {
  const env = { ...process.env, GH_PROMPT_DISABLED: '1' }
  if (bin !== 'gh') delete env.GH_TOKEN
  return execFileSync(bin, args, {
    cwd: root, encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'],
    ...options, env: { ...env, ...options.env },
  })?.trim()
}

export function modeFor(args) {
  const { values } = parseArgs({ args, options: {
    'dry-run': { type: 'boolean' }, draft: { type: 'boolean' },
    publish: { type: 'boolean' }, ci: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
  } })
  if (Object.keys(values).length > 1) throw new Error('Choose only one release mode.')
  return Object.keys(values)[0] ?? 'interactive'
}

function cleanHead() {
  if (command('git', ['status', '--porcelain', '--untracked-files=all']))
    throw new Error('Commit or set aside local changes before creating a GitHub release.')
  return command('git', ['rev-parse', 'HEAD'])
}

function build(plugin, tag) {
  command(process.execPath, ['scripts/package.mjs', '--check'], { stdio: 'inherit' })
  command(process.execPath, ['--test'], {
    stdio: 'inherit', env: { GITHUB_REF_TYPE: 'tag', GITHUB_REF_NAME: tag },
  })
  command(process.execPath, ['scripts/package.mjs', '--bundle'], { stdio: 'inherit' })

  // Never upload dist/* blindly. An older build might have left other archives behind.
  const assets = [`${plugin.name}.zip`, 'SHA256SUMS'].map(name => {
    const path = `dist/${name}`
    const bytes = read(path)
    return { name, path, size: bytes.length, digest: 'sha256:' + sha256(bytes) }
  })
  const [archive, checksums] = assets
  const expected = `${archive.digest.slice('sha256:'.length)}  ${archive.name}\n`
  if (read(checksums.path).toString() !== expected) throw new Error('Local ZIP checksum mismatch.')
  return assets
}

export function checkAssets(release, assets) {
  const missing = new Map(assets.map(a => [a.name, a]))
  for (const remote of release.assets) {
    const expected = missing.get(remote.name)
    if (!expected || remote.state !== 'uploaded' || expected.size !== remote.size || expected.digest !== remote.digest)
      throw new Error(`Unexpected or mismatched asset ${remote.name}. Inspect the release on GitHub.`)
    missing.delete(remote.name)
  }
  return [...missing.values()]
}

export function publish({ repo, tag, head, assets, mode, title, ref, releaseId }, gh) {
  if (!['draft', 'publish', 'ci'].includes(mode)) throw new Error('Explicit remote mode required.')
  if (mode === 'ci' && ref !== `refs/tags/${tag}`) throw new Error(`Expected tag ${tag}, got ${ref}.`)
  const api = (path, ...args) => JSON.parse(gh(['api', '--hostname', 'github.com', `repos/${repo}/${path}`, ...args]))
  const release = (action, ...args) => gh(['release', action, tag, '--repo', `github.com/${repo}`, ...args])
  function verifyTag() {
    if (api(`commits/refs/tags/${tag}`).sha !== head)
      throw new Error(`Tag ${tag} points to a different commit.`)
  }
  function verifyTarget() {
    if (api('git/ref/heads/main').object.sha !== head) throw new Error('HEAD must match GitHub main.')
    if (mode === 'ci') return verifyTag()
    const refs = api(`git/matching-refs/tags/${tag}`)
    if (refs.some(r => r.ref === `refs/tags/${tag}`)) verifyTag()
  }
  function findRelease() {
    const matches = api('releases?per_page=100', '--paginate', '--slurp').flat().filter(r => r.tag_name === tag)
    if (matches.length > 1) throw new Error(`Multiple releases found for ${tag}. Check GitHub.`)
    return matches[0]
  }
  function uploadMissing(target) {
    const missing = checkAssets(target, assets)
    if (missing.length) release('upload', ...missing.map(a => a.path))
    const verified = api(`releases/${target.id}`)
    if (verified.tag_name !== tag || verified.draft !== target.draft || checkAssets(verified, assets).length)
      throw new Error('Release verification failed. Check GitHub before retrying.')
    return verified
  }

  let draft = findRelease()
  // A web release may also trigger a tag push. Neither event should republish it.
  if (mode === 'ci' && (releaseId || draft?.draft === false)) {
    if (!draft || draft.draft || (releaseId && String(draft.id) !== releaseId))
      throw new Error(`No matching published release for ${tag}.`)
    verifyTag()
    return uploadMissing(draft).html_url
  }

  verifyTarget()
  if (!draft) {
    const notes = [
      '[Installation guide](https://omniusd.theopenreality.com/get-started.md)',
      '- `theomniusd.zip` — portable Agent Plugins 1.0.0 package. 标准插件包。',
      '- `SHA256SUMS` — verify the ZIP with `shasum -a 256 -c SHA256SUMS`.',
    ].join('\n')
    // The releases list can lag behind a successful create. Use the returned draft directly.
    draft = api('releases', '--method', 'POST', '-F', 'draft=true',
      '-f', `tag_name=${tag}`, '-f', `target_commitish=${head}`, '-f', `name=${title}`, '-f', `body=${notes}`)
  }
  if (!draft?.draft || draft.tag_name !== tag) throw new Error(`No writable draft for ${tag}. A published release cannot be overwritten.`)
  if (draft.target_commitish !== head) throw new Error(`Draft ${tag} targets another commit.`)

  const verified = uploadMissing(draft)
  if (verified.target_commitish !== head) throw new Error('Draft target changed during upload.')
  if (mode === 'draft') return verified.html_url

  verifyTarget()
  release('edit', '--draft=false', '--latest')
  const live = api('releases/latest')
  if (live.id !== draft.id || live.tag_name !== tag || live.draft || checkAssets(live, assets).length)
    throw new Error(`Publish requested. Check ${tag} and Latest on GitHub before retrying.`)
  return live.html_url
}

async function main() {
  const mode = modeFor(process.argv.slice(2))
  if (mode === 'help') return console.log(help)
  const plugin = JSON.parse(read('plugin.json'))
  const match = /^https:\/\/github\.com\/([\w-]+\/[\w.-]+)$/.exec(plugin.repository)
  if (!match) throw new Error('Expected a GitHub repository URL in plugin.json.')
  const repo = match[1]
  const tag = `v${plugin.version}`
  if (mode === 'interactive') {
    if (!process.stdin.isTTY) throw new Error('Use an interactive terminal or pnpm release --dry-run.')
    const rl = createInterface({ input: process.stdin, output: process.stdout })
    try {
      const pushed = await releaseFromMain({
        cwd: root, ask: prompt => rl.question(prompt), build: version => build(plugin, `v${version}`),
      })
      if (!pushed) return console.log('Release cancelled.')
      return console.log(`Pushed ${pushed}. Follow the release at ${plugin.repository}/actions/workflows/release.yml`)
    } finally {
      rl.close()
    }
  }
  const { GITHUB_REF: ref, RELEASE_ID: releaseId } = process.env
  const head = mode === 'dry-run' ? undefined : cleanHead()
  const assets = build(plugin, mode === 'ci' ? process.env.GITHUB_REF_NAME : tag)
  const title = `${plugin.extensions['com.openai'].interface.displayName} ${tag}`
  console.log(`\n${repo} · ${title} · ${mode}`)
  for (const a of assets) console.log(`  ${a.path}  ${a.size} bytes`)
  if (mode === 'dry-run') return console.log('Local preview only. No tag or GitHub release created.')
  if (cleanHead() !== head) throw new Error('HEAD changed during the build.')
  const url = publish({ repo, tag, head, assets, mode, title, ref, releaseId }, args => command('gh', args))
  console.log(`${mode === 'draft' ? 'Verified draft' : 'Published'} · ${url}`)
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try { await main() } catch (e) {
    console.error('Release stopped:', e.message)
    process.exitCode = 1
  }
}
