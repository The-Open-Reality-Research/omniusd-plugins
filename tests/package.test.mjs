import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const read = path => readFileSync(path, 'utf8')
const plugin = JSON.parse(read('plugin.json'))
const skill = 'skills/get-3d-models'

test('the complete skill includes every referenced guide and local editor', () => {
  const instructions = read(`${skill}/SKILL.md`)
  assert.match(instructions, /^---\r?\nname: get-3d-models\r?\ndescription: .+/)
  for (const name of ['download', 'convert', 'edit']) {
    const path = `references/${name}.md`
    assert.ok(instructions.includes(`(${path})`))
    assert.ok(read(`${skill}/${path}`).trim())
  }
  const editor = 'scripts/edit_materials.py'
  assert.ok(read(`${skill}/references/edit.md`).includes(editor))
  assert.ok(read(`${skill}/${editor}`).trim())
  assert.ok(instructions.includes('scripts/omniusd.mjs'))
  for (const tool of ['search_assets', 'get_asset', 'preview_asset']) assert.ok(instructions.includes(tool))
})

if (process.env.GITHUB_REF_TYPE === 'tag') {
  test('release tag matches the plugin version', () => {
    assert.equal(process.env.GITHUB_REF_NAME, `v${plugin.version}`)
  })
}

test('Pi loads the shared skills and registers only the configured MCP servers', async () => {
  const { pi } = JSON.parse(read('package.json'))
  assert.deepEqual(pi.skills, ['./skills/*/SKILL.md'])
  assert.deepEqual(pi.extensions, ['./pi-extension/index.mjs'])
  const { default: load } = await import(new URL('../' + pi.extensions[0], import.meta.url))
  const servers = []
  load({ registerMcpServer: (name, config) => servers.push([name, config]) })
  const { url } = JSON.parse(read('mcp.json')).mcpServers[plugin.name]
  assert.deepEqual(servers, [[plugin.name, { url, description: plugin.description }]])
  assert.throws(() => load({}), /Pi 0\.99\.0/)
})
