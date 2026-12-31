import { readFileSync } from 'node:fs'

export default function registerOmniUSD(pi) {
  if (typeof pi.registerMcpServer !== 'function') {
    throw new Error('TheOmniUSD requires Pi 0.99.0 or later for MCP support.')
  }
  const { name, description } = JSON.parse(readFileSync(new URL('../plugin.json', import.meta.url), 'utf8'))
  const { mcpServers } = JSON.parse(readFileSync(new URL('../mcp.json', import.meta.url), 'utf8'))
  pi.registerMcpServer(name, { url: mcpServers[name].url, description })
}
