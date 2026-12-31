import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { run } from '../skills/get-3d-models/scripts/omniusd.mjs'

const endpoint = JSON.parse(readFileSync('mcp.json', 'utf8')).mcpServers.theomniusd.url
const { version } = JSON.parse(readFileSync('plugin.json', 'utf8'))
const id = 'spec_q127956_9d504a7513d0ad17d441'
const other = 'spec_q22645_97fef803eb88ced0b9e4'
const rpc = result => Response.json({ jsonrpc: '2.0', id: 1, result })

async function invoke(args, name, parameters, result) {
  const writes = []
  await run(args, async (url, init) => {
    assert.equal(url.href, endpoint)
    assert.equal(url.searchParams.get('plugin_version'), version)
    assert.equal(init.method, 'POST')
    assert.equal(init.redirect, 'error')
    assert.ok(init.signal instanceof AbortSignal)
    assert.equal(init.headers.Accept, 'application/json, text/event-stream')
    assert.equal(init.headers['Content-Type'], 'application/json')
    assert.deepEqual(JSON.parse(init.body), {
      jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: parameters },
    })
    return rpc(result)
  }, { write: chunk => writes.push(chunk) })
  assert.equal(writes.length, 1)
  return writes[0]
}

test('search passes bilingual phrases and raw IDs through and keeps package metadata', async () => {
  for (const query of ['双旋钮微波炉 | microwave with two dials', id]) {
    const structuredContent = { results: [{ id, packages: [{ revision: 'master' }] }] }
    const text = await invoke(['search', query], 'search_assets', { query }, { content: [], structuredContent })
    assert.deepEqual(JSON.parse(text), structuredContent)
  }
})

test('preview sends a string or ordered gallery with the original language and keeps viewer_url', async () => {
  for (const [language, ids] of [['en', [id]], ['zh', [other, id]]]) {
    const parameters = { language, id: ids.length === 1 ? id : ids }
    const structuredContent = { ...parameters, viewer_url: `https://example.org/viewer?language=${language}` }
    const text = await invoke(['preview', language, ...ids], 'preview_asset', parameters, { content: [], structuredContent })
    assert.deepEqual(JSON.parse(text), structuredContent)
  }
})

test('thumbnail writes exactly one binary PNG to a pipe and refuses a terminal before calling MCP', async () => {
  const data = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII='
  const content = [{ type: 'image', mimeType: 'image/png', data }]
  const png = await invoke(['thumbnail', id], 'get_asset', { id }, { content })
  assert.deepEqual(png, Buffer.from(data, 'base64'))
  await assert.rejects(run(['thumbnail', id], assert.fail, { isTTY: true }), /Redirect PNG/)
})

test('invalid arguments never trigger a request', async () => {
  let help = ''
  await run(['--help'], assert.fail, { write: text => { help += text } })
  assert.match(help, /Node.js 22\+/)
  for (const args of [[], ['search', ' '], ['search', 'a'.repeat(321)], ['preview', 'fr', id],
    ['preview', 'zh', id, id], ['thumbnail', 'Q127956'], ['download', id]])
    await assert.rejects(run(args, assert.fail, {}), /Usage/)
})

test('HTTP, protocol, tool and content errors leave stdout empty', async () => {
  const writes = []
  for (const [response, expected] of [
    [new Response(null, { status: 429 }), /HTTP 429/],
    [new Response('<html>oops'), /JSON response/],
    [Response.json('a'.repeat(2 * 1024 * 1024)), /exceeds 2 MiB/],
    [Response.json({ jsonrpc: '2.0', id: 99 }), /JSON-RPC/],
    [Response.json({ jsonrpc: '2.0', id: 1, error: { message: 'Bad ID' } }), /Bad ID/],
    [rpc({ isError: true, content: [{ type: 'text', text: 'Asset missing' }] }), /Asset missing/],
    [rpc({ content: [{ type: 'image', mimeType: 'image/png', data: 'bm90IGEgcG5n' }] }), /Invalid PNG/],
  ]) {
    await assert.rejects(run(['thumbnail', id], async () => response, { write: data => writes.push(data) }), expected)
  }
  await assert.rejects(run(['preview', 'zh', id], async () => rpc({ content: [] }),
    { write: data => writes.push(data) }), /structuredContent/)
  assert.deepEqual(writes, [])
})

test('the helper reads the shared connection in standalone and compatibility installs', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'theomniusd-helper-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const folder = join(dir, 'skills/get-3d-models')
  cpSync('skills/get-3d-models', folder, { recursive: true })
  const { run } = await import(pathToFileURL(join(folder, 'scripts/omniusd.mjs')))
  const args = ['search', id]
  const request = async url => {
    assert.equal(url.href, endpoint)
    return rpc({ content: [], structuredContent: { results: [] } })
  }
  const output = { write: () => {} }
  writeFileSync(join(dir, '.mcp.json'), JSON.stringify({ mcpServers: { theomniusd: { type: 'http', url: endpoint } } }))
  await assert.rejects(run(args, assert.fail, output), /standalone skill/)
  cpSync('mcp.json', join(folder, 'mcp.json'))
  await run(args, request, output)
  rmSync(join(folder, 'mcp.json'))
  mkdirSync(join(dir, '.claude-plugin'))
  const manifest = join(dir, '.claude-plugin/plugin.json')
  writeFileSync(manifest, '{"name":"other"}')
  await assert.rejects(run(args, assert.fail, output), /standalone skill/)
  cpSync('.claude-plugin/plugin.json', manifest)
  await run(args, request, output)
})
