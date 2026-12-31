import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = path => readFileSync(join(root, path))
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')

const help = `npm run release                     Build, test and preview locally
npm run release -- --dry-run        Same local preview, without GitHub access
npm run release -- --draft          Upload and verify a GitHub draft
npm run release -- --publish        Verify the draft and publish it as Latest

Both remote modes require a clean checkout at the published main commit.
The script never commits, pushes, deletes or overwrites release assets.`

function command(bin, args, options = {}) {
  return execFileSync(bin, args, {
    cwd: root, encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'],
    env: { ...process.env, GH_PROMPT_DISABLED: '1' }, ...options,
  })?.trim()
}

export function modeFor(args) {
  const { values } = parseArgs({ args, options: {
    'dry-run': { type: 'boolean' }, draft: { type: 'boolean' },
    publish: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
  } })
  if (Object.keys(values).length > 1) throw new Error('Choose only one release mode.')
  return Object.keys(values)[0] ?? 'dry-run'
}

function cleanHead() {
  if (command('git', ['status', '--porcelain', '--untracked-files=all']))
    throw new Error('Commit or set aside local changes before creating a GitHub release.')
  return command('git', ['rev-parse', 'HEAD'])
}

function build(plugin, tag) {
  command(process.execPath, ['scripts/package.mjs', '--check'], { stdio: 'inherit' })
  command(process.execPath, ['--test'], {
    stdio: 'inherit', env: { ...process.env, GITHUB_REF_TYPE: 'tag', GITHUB_REF_NAME: tag },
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

export function publish({ repo, tag, head, assets, mode, title }, gh) {
  if (mode !== 'draft' && mode !== 'publish') throw new Error('Explicit remote mode required.')
  const api = (path, ...args) => JSON.parse(gh(['api', '--hostname', 'github.com', `repos/${repo}/${path}`, ...args]))
  const release = (action, ...args) => gh(['release', action, tag, '--repo', `github.com/${repo}`, ...args])
  function verifyTarget() {
    if (api('git/ref/heads/main').object.sha !== head) throw new Error('HEAD must match GitHub main.')
    const refs = api(`git/matching-refs/tags/${tag}`)
    if (refs.some(r => r.ref === `refs/tags/${tag}`) && api(`commits/${tag}`).sha !== head)
      throw new Error(`Tag ${tag} already points to a different commit.`)
  }
  function findRelease() {
    const matches = api('releases?per_page=100', '--paginate', '--slurp').flat().filter(r => r.tag_name === tag)
    if (matches.length > 1) throw new Error(`Multiple releases found for ${tag}. Check GitHub.`)
    return matches[0]
  }
  verifyTarget()
  let draft = findRelease()
  if (!draft) {
    const notes = [
      '[Installation guide](https://omniusd.theopenreality.com/get-started.md)',
      '- `theomniusd.zip` — portable Agent Plugins 1.0.0 package. 标准插件包。',
      '- `SHA256SUMS` — verify the ZIP with `shasum -a 256 -c SHA256SUMS`.',
    ].join('\n')
    release('create', '--draft', '--target', head, '--title', title, '--notes', notes)
    draft = findRelease()
  }
  if (!draft?.draft) throw new Error(`No writable draft for ${tag}. A published release cannot be overwritten.`)
  if (draft.target_commitish !== head) throw new Error(`Draft ${tag} targets another commit.`)

  // A retry can complete an interrupted upload, never replace a different file.
  const missing = checkAssets(draft, assets)
  if (missing.length) release('upload', ...missing.map(a => a.path))
  const verified = api(`releases/${draft.id}`)
  if (!verified.draft || verified.tag_name !== tag || verified.target_commitish !== head ||
      checkAssets(verified, assets).length) throw new Error('Draft verification failed. Check GitHub before retrying.')
  if (mode === 'draft') return verified.html_url

  verifyTarget()
  release('edit', '--draft=false', '--latest')
  const live = api('releases/latest')
  if (live.id !== draft.id || live.tag_name !== tag || live.draft || checkAssets(live, assets).length)
    throw new Error(`Publish requested. Check ${tag} and Latest on GitHub before retrying.`)
  return live.html_url
}

function main() {
  const mode = modeFor(process.argv.slice(2))
  if (mode === 'help') return console.log(help)
  const plugin = JSON.parse(read('plugin.json'))
  const match = /^https:\/\/github\.com\/([\w-]+\/[\w.-]+)$/.exec(plugin.repository)
  if (!match) throw new Error('Expected a GitHub repository URL in plugin.json.')
  const repo = match[1]
  const tag = `v${plugin.version}`
  const head = mode === 'dry-run' ? undefined : cleanHead()
  const assets = build(plugin, tag)
  const title = `${plugin.extensions['com.openai'].interface.displayName} ${tag}`
  console.log(`\n${repo} · ${title} · ${mode}`)
  for (const a of assets) console.log(`  ${a.path}  ${a.size} bytes`)
  if (mode === 'dry-run') return console.log('Local preview only. No tag or GitHub release created.')
  if (cleanHead() !== head) throw new Error('HEAD changed during the build.')
  const url = publish({ repo, tag, head, assets, mode, title }, args => command('gh', args))
  console.log(`${mode === 'draft' ? 'Verified draft' : 'Published'} · ${url}`)
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try { main() } catch (e) {
    console.error('Release stopped:', e.message)
    process.exitCode = 1
  }
}
