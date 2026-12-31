import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { versionUpdates } from './package.mjs'

function parts(version) {
  if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version))
    throw new Error('Expected a release version like 1.2.3.')
  return version.split('.').map(BigInt)
}

export function choicesFor(current) {
  const [major, minor, patch] = parts(current)
  return {
    patch: `${major}.${minor}.${patch + 1n}`,
    minor: `${major}.${minor + 1n}.0`,
    major: `${major + 1n}.0.0`,
    current,
  }
}

export function selectVersion(current, choice) {
  const choices = choicesFor(current)
  if (Object.hasOwn(choices, choice)) return choices[choice]
  const previous = parts(current)
  const next = parts(choice)
  const index = next.findIndex((n, i) => n !== previous[i])
  if (index < 0 || next[index] < previous[index])
    throw new Error('Enter a higher version or select current for an untagged version.')
  return choice
}

export async function releaseFromMain({ cwd, ask, build }) {
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
  function checkMain() {
    if (git('branch', '--show-current') !== 'main' || git('status', '--porcelain'))
      throw new Error('Start on a clean main branch. Commit or set aside your changes first.')
    return git('rev-parse', 'HEAD')
  }

  const head = checkMain()
  const { version: current } = JSON.parse(readFileSync(join(cwd, 'plugin.json'), 'utf8'))
  const remote = git('ls-remote', '--refs', 'origin', 'refs/heads/main', 'refs/tags/v*')
  const refs = new Map(remote.split('\n').map(line => line.split('\t').reverse()))
  const main = refs.get('refs/heads/main')
  if (!main || spawnSync('git', ['merge-base', '--is-ancestor', main, head], { cwd }).status !== 0)
    throw new Error('Sync main with origin before releasing.')
  const localTags = new Set(git('tag', '--list', 'v*').split('\n'))
  const hasTag = tag => localTags.has(tag) || refs.has('refs/tags/' + tag)
  const choices = choicesFor(current)
  if (hasTag('v' + current)) delete choices.current
  const names = Object.keys(choices)
  const menu = names.map((name, i) => `  ${i + 1}) ${name.padEnd(8)} ${choices[name]}`).join('\n')
  const input = (await ask(`\nCurrent version: ${current}\n${menu}\nChoose a number, name or X.Y.Z (Enter to cancel): `)).trim()
  if (!input) return
  const choice = /^[1-4]$/.test(input) ? names[Number(input) - 1] : input
  const version = selectVersion(current, choice ?? input)
  const tag = 'v' + version
  if (hasTag(tag)) throw new Error(`Tag ${tag} already exists. Choose a new version.`)

  const origin = git('remote', 'get-url', '--push', 'origin').replace(/(https?:\/\/)[^/]*@/, '$1')
  const pending = git('log', '--oneline', `${main}..HEAD`)
  if (pending) console.log('Commits to push:\n' + pending)
  if (!/^y(es)?$/i.test((await ask(`Push main and ${tag} to ${origin} and publish on GitHub? [y/N] `)).trim())) return
  if (checkMain() !== head) throw new Error('HEAD changed during version selection.')

  const updates = versionUpdates(cwd, version)
  try {
    for (const { target, after } of updates) writeFileSync(target, after)
    build(version)
    if (git('rev-parse', 'HEAD') !== head || updates.some(edit => readFileSync(edit.target, 'utf8') !== edit.after))
      throw new Error('The checkout changed during the build.')
    if (updates.length)
      git('commit', '--only', '-m', `Release ${tag}`, '--', ...updates.map(edit => edit.path))
  } catch (error) {
    // Undo only our own edits, leaving concurrent changes untouched.
    for (const { target, before, after } of updates)
      if (readFileSync(target, 'utf8') === after) writeFileSync(target, before)
    throw error
  }

  const commit = checkMain()
  // Create the local tag only once GitHub has accepted both refs.
  git('push', '--quiet', '--atomic', '--no-follow-tags', 'origin', `${commit}:refs/heads/main`, `${commit}:refs/tags/${tag}`)
  git('tag', tag, commit)
  return tag
}
