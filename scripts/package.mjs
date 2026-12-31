import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const codexCatalog = '.agents/plugins/marketplace.json'
const claudeCatalog = '.claude-plugin/marketplace.json'
const skill = 'skills/get-3d-models'
const packageFiles = [
  'plugin.json', 'mcp.json', 'LICENSE', 'assets/icon.jpg', `${skill}/SKILL.md`,
  `${skill}/references/download.md`, `${skill}/references/convert.md`, `${skill}/references/edit.md`,
  `${skill}/scripts/edit_materials.py`, `${skill}/scripts/omniusd.mjs`,
]
// Client-specific installers read these from the repository only.
const clients = [
  '.claude-plugin/plugin.json', '.codex-plugin/plugin.json', '.cursor-plugin/plugin.json',
  '.github/plugin/plugin.json', '.kimi-plugin/plugin.json',
  'gemini-extension.json',
]

// Accept only regular files from the explicit lists above. Check parent
// directories too, including the output directory and any existing ZIPs.
function file(path, output = false, base = root) {
  let current = base
  for (const part of path.split('/')) {
    current = join(current, part)
    const stat = lstatSync(current, { throwIfNoEntry: false })
    if (!stat && output) return join(base, path)
    assert(stat, `Missing ${path}`)
    assert(!stat.isSymbolicLink(), `Unexpected symlink: ${current}`)
    if (current === join(base, path)) assert(stat.isFile(), `Expected file: ${path}`)
  }
  return current
}

// Prepare all edits before writing any file. Schema versions are independent.
export function versionUpdates(cwd, version) {
  return ['plugin.json', 'package.json', 'server.json', 'mcp.json', ...clients, claudeCatalog].flatMap(path => {
    const target = file(path, false, cwd)
    const before = readFileSync(target, 'utf8')
    const manifest = JSON.parse(before)
    const original = JSON.stringify(manifest)
    const entry = path === claudeCatalog ? manifest.metadata : manifest
    if (path !== 'mcp.json') entry.version = version
    const server = path === 'server.json' ? manifest.remotes[0] : manifest.mcpServers?.theomniusd
    if (server) {
      const key = path === 'gemini-extension.json' ? 'httpUrl' : 'url'
      const endpoint = new URL(server[key])
      endpoint.searchParams.set('plugin_version', version)
      server[key] = endpoint.href
    }
    if (JSON.stringify(manifest) === original) return []
    return [{ path, target, before, after: JSON.stringify(manifest, null, 2) + '\n' }]
  })
}

function json(path) {
  try {
    return JSON.parse(readFileSync(file(path), 'utf8'))
  } catch (error) {
    throw new Error(`${path}: ${error.message}`)
  }
}

function check() {
  const plugin = json('plugin.json')
  const { name, version } = plugin
  assert.equal(name, 'theomniusd', 'plugin.json: unexpected ID')
  assert.match(version, /^\d+\.\d+\.\d+$/, 'plugin.json: invalid release version')
  assert.equal(json('package.json').version, version, 'package.json: version mismatch')
  assert.equal(plugin.$schema, 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json')
  const mcp = json('mcp.json')
  assert.equal(mcp.$schema, 'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json')
  const url = mcp.mcpServers?.[name]?.url
  assert.match(url, /^https:\/\/[^@?#]+\?[^#]+$/, 'mcp.json: expected a versioned public HTTPS endpoint')
  const endpoint = new URL(url)
  assert(!endpoint.username && !endpoint.password, 'mcp.json: credentials are not allowed')
  assert.equal(endpoint.search, `?plugin_version=${version}`, 'mcp.json: plugin_version mismatch')
  const remote = { type: 'streamable-http', url }
  assert.deepEqual(mcp.mcpServers, { [name]: remote }, 'mcp.json: expected one Streamable HTTP server')
  const registry = json('server.json')
  assert.equal(registry.version, version, 'server.json: version mismatch')
  assert.deepEqual(registry.remotes, [remote], 'server.json: endpoint mismatch')

  for (const path of [codexCatalog, claudeCatalog]) {
    const catalog = json(path)
    assert.equal(catalog.name, 'theopenreality', path)
    assert.deepEqual(catalog.plugins.map(entry => entry.name), [name], path)
    const [entry] = catalog.plugins
    assert.deepEqual(entry.source, path === codexCatalog ? { source: 'local', path: './' } : './', path)
    assert(!('mcpServers' in entry), `${path}: declare MCP in the plugin, not the catalog`)
    if (path === claudeCatalog) {
      assert.equal(catalog.owner.name, plugin.author.name, path)
      assert.equal(catalog.metadata.version, version, path)
    }
  }

  for (const path of clients) {
    const manifest = json(path)
    assert.equal(manifest.name, name, `${path}: ID mismatch`)
    assert.equal(manifest.version, version, `${path}: version mismatch`)
    let server = { url }
    if (path === 'gemini-extension.json') server = { httpUrl: url }
    if (path.startsWith('.claude-plugin/') || path.startsWith('.github/')) server = { type: 'http', url }
    assert.deepEqual(manifest.mcpServers, { [name]: server }, `${path}: check MCP against mcp.json`)
    if (path === '.kimi-plugin/plugin.json' || path === '.codex-plugin/plugin.json')
      assert.equal(manifest.skills, './skills/', path)
  }
  assert.deepEqual(json('.codex-plugin/plugin.json').interface, plugin.extensions['com.openai'].interface,
    'Keep the Codex interface in sync with the portable package')
  for (const path of packageFiles) file(path)
  const directories = readdirSync(join(root, 'skills'), { withFileTypes: true }).filter(d => d.isDirectory())
  assert.deepEqual(directories.map(d => d.name), ['get-3d-models'], 'Review the list of packaged skills')
  console.log(`${name} ${version}: both catalogs, manifests and skill resources verified.`)
  return name
}

// Copy hand-written files byte for byte. Never package a checkout recursively.
function bundle(name) {
  const archive = `${name}.zip`
  const target = file(`dist/${archive}`, true)
  const checksums = file('dist/SHA256SUMS', true)
  execFileSync('python3', ['scripts/bundle.py', target, ...packageFiles], { cwd: root, stdio: 'inherit' })
  const digest = createHash('sha256').update(readFileSync(target)).digest('hex')
  writeFileSync(checksums, `${digest}  ${archive}\n`)
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [mode, ...extra] = process.argv.slice(2)
  assert(['--check', '--bundle'].includes(mode) && !extra.length, 'Use --check or --bundle')
  const name = check()
  if (mode === '--bundle') bundle(name)
}
