import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const read = path => readFileSync(path, 'utf8')
const plugin = JSON.parse(read('plugin.json'))
const mcp = JSON.parse(read('mcp.json'))
const guide = 'https://omniusd.theopenreality.com/get-started.md'

test('the portable manifest uses standard fields and points to local artwork', () => {
  assert.deepEqual(Object.keys(plugin).sort(),
    ['$schema', 'name', 'version', 'description', 'author', 'repository', 'license', 'keywords', 'extensions'].sort())
  const ui = plugin.extensions['com.openai'].interface
  assert.equal(ui.logo, './assets/icon.jpg')
  assert.equal(ui.logo, ui.composerIcon)
  assert.ok(readFileSync(ui.logo).length)
  assert.equal(ui.longDescription, plugin.description)
  assert.ok(ui.defaultPrompt.length >= 1 && ui.defaultPrompt.length <= 3)
})

test('Doubao metadata matches the standard MCP service and skill', () => {
  const extension = plugin.extensions['com.doubao']
  assert.deepEqual(Object.keys(extension.mcpServers), Object.keys(mcp.mcpServers))
  for (const item of [extension, extension.mcpServers[plugin.name]]) {
    for (const language of ['zh', 'en']) {
      assert.equal(item.displayName[language], 'TheOmniUSD 100k')
      assert.ok(item.displayDescription[language].trim())
    }
  }
  const skill = read('skills/get-3d-models/SKILL.md')
  assert.match(skill, /^metadata:\r?\n  display_name: .+\r?\n  display_description: .+/m)
})

test('plugin documentation links to the hosted guide and names only the portable ZIP', () => {
  for (const path of ['README.md', 'README.zh-CN.md', 'CONTRIBUTING.md']) {
    const text = read(path)
    assert.ok(text.includes(guide), path)
    assert.doesNotMatch(text, /\.\/get-started\.md|plugins\/theomniusd|plugins\.config\.json|npm run generate/, path)
    assert.deepEqual([...new Set(text.match(/[\w.-]+\.zip/g))], [`${plugin.name}.zip`], path)
  }
})

test('contributor documentation links to the repository catalogs and direct plugin manifests', () => {
  const notes = read('CONTRIBUTING.md')
  for (const dir of ['.agents/plugins', '.claude-plugin'])
    assert.ok(notes.includes(`](./${dir}/marketplace.json)`), dir)
  for (const dir of ['.claude-plugin', '.codex-plugin', '.github/plugin', '.cursor-plugin', '.kimi-plugin'])
    assert.ok(notes.includes(`](./${dir}/plugin.json)`), dir)
})

test('each README has one copyable quick-start prompt and leaves client details in the guide', () => {
  for (const [path, heading] of [['README.md', 'Quick start'], ['README.zh-CN.md', '快速开始']]) {
    const text = read(path).replaceAll('\r\n', '\n')
    const sections = text.split(`## ${heading}\n`)
    assert.equal(sections.length, 2, path)
    const quickStart = sections[1].split('\n## ')[0].trim()
    const parts = quickStart.match(/^([^\n]+)\n\n```text\n([^\n]+)\n```$/)
    assert.ok(parts, path)
    const [, intro, prompt] = parts
    assert.match(intro, /agent/i, path)
    assert.ok(prompt.includes(guide), path)
    assert.match(prompt, /install|安装/i, path)
    assert.ok(prompt.includes('TheOmniUSD'), path)
    assert.ok(text.includes(`href="${guide}"`), path)
    assert.doesNotMatch(text, /get-started\.md#|releases\/latest\/download\/|#supported-agents|#支持的智能体/)
    assert.doesNotMatch(text, /^## (Supported agents|支持的智能体)$/mi)
    assert.doesNotMatch(text, /^(?:#+ |\*\*)(?:China|International|国内|国际)(?:\*\*|$)/mi)
  }
})
