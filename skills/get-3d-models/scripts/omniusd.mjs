import { existsSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const assetId = /^spec_q[1-9]\d*_[0-9a-f]{20}$/
const usage = `Usage: node scripts/omniusd.mjs <command> (Node.js 22+, HTTPS access)
  search "中文 | English"  Search in both languages or supply a single exact ID (max 320 UTF-16 units).
  preview zh|en ID [ID...]  Get a viewer_url for 1–10 distinct model IDs.
  thumbnail ID > image.png  Write a PNG to a file or pipe, never to the terminal.
Search and preview print JSON. No command downloads a 3D model.`

function parameters([command, ...args], tty) {
  const [first, ...ids] = args
  if (command === 'search' && args.length === 1 && first.trim() && first.length <= 320)
    return { name: 'search_assets', arguments: { query: first } }
  if (command === 'preview' && ['en', 'zh'].includes(first) && ids.length && ids.length <= 10
    && new Set(ids).size === ids.length && ids.every(id => assetId.test(id)))
    return { name: 'preview_asset', arguments: { id: ids.length === 1 ? ids[0] : ids, language: first } }
  if (command === 'thumbnail' && args.length === 1 && assetId.test(first)) {
    if (tty) throw new Error('Redirect PNG output to a file, e.g. thumbnail ID > preview.png')
    return { name: 'get_asset', arguments: { id: first } }
  }
  throw new Error(usage)
}

// A standalone installation gets the same mcp.json beside SKILL.md.
// Never use an unrelated MCP server from the client's own settings.
function endpoint() {
  const file = path => new URL(path, import.meta.url)
  const read = path => JSON.parse(readFileSync(file(path), 'utf8'))
  const schema = 'https://agent-plugins.org/schemas/1.0.0/'
  let config
  let type = 'streamable-http'
  if (existsSync(file('../mcp.json'))) {
    config = read('../mcp.json')
  } else if (existsSync(file('../../../plugin.json')) &&
    read('../../../plugin.json').$schema === schema + 'plugin.schema.json') {
    config = read('../../../mcp.json')
  } else if (existsSync(file('../../../.claude-plugin/plugin.json'))) {
    const manifest = read('../../../.claude-plugin/plugin.json')
    type = 'http'
    if (manifest.name === 'theomniusd') config = manifest
  }
  const server = config?.mcpServers?.theomniusd
  if (server?.type !== type || (type === 'streamable-http' && config.$schema !== schema + 'mcp.schema.json'))
    throw new Error('Missing TheOmniUSD service. For a standalone skill, copy the plugin mcp.json next to SKILL.md.')
  const url = new URL(server.url)
  if (url.protocol !== 'https:' || url.username || url.password)
    throw new Error('Expected a public HTTPS service in the plugin MCP configuration')
  return url
}

async function call(params, request) {
  const url = endpoint()
  const response = await request(url, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30_000),
    headers: { Accept: 'application/json, text/event-stream', 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params }),
  })
  if (!response.ok) throw new Error(`MCP request failed (HTTP ${response.status})`)
  if (!/^application\/json\s*(;|$)/i.test(response.headers.get('content-type')))
    throw new Error('Expected a JSON response from the MCP server')
  // The largest result is a 1 MiB thumbnail encoded in base64.
  const chunks = []
  let size = 0
  for await (const chunk of response.body) {
    size += chunk.length
    if (size > 2 * 1024 * 1024) throw new Error('MCP response exceeds 2 MiB')
    chunks.push(chunk)
  }
  const message = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  if (message?.jsonrpc !== '2.0' || message.id !== 1)
    throw new Error('Invalid JSON-RPC response')
  if (message.error) throw new Error(message.error.message || 'JSON-RPC error')
  const { result } = message
  if (result?.isError) throw new Error(result.content?.[0]?.text || 'MCP tool error')
  if (!Array.isArray(result?.content)) throw new Error('Invalid MCP tool result')
  return result
}

export async function run(args, request = fetch, output = process.stdout) {
  if (args.length === 1 && ['-h', '--help'].includes(args[0])) {
    output.write(usage + '\n')
    return
  }
  const params = parameters(args, output.isTTY)
  const { content, structuredContent: data } = await call(params, request)
  if (params.name === 'get_asset') {
    const [image] = content
    if (content.length !== 1 || image?.type !== 'image' || image.mimeType !== 'image/png'
      || typeof image.data !== 'string') throw new Error('Expected one PNG thumbnail')
    const png = Buffer.from(image.data, 'base64')
    if (png.length > 1024 * 1024 || png.toString('base64') !== image.data
      || png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a')
      throw new Error('Invalid PNG thumbnail')
    output.write(png)
  } else {
    const valid = params.name === 'search_assets'
      ? Array.isArray(data?.results)
      : URL.canParse(data?.viewer_url) && new URL(data.viewer_url).protocol === 'https:'
    if (!valid)
      throw new Error('Missing or invalid structuredContent')
    output.write(JSON.stringify(data) + '\n')
  }
}

if (import.meta.main ?? (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)) {
  try {
    await run(process.argv.slice(2))
  } catch (error) {
    console.error('TheOmniUSD:', error.message.slice(0, 512))
    process.exitCode = 1
  }
}
