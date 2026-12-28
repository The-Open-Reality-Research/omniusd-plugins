# Set up TheOmniUSD 100k

Set up TheOmniUSD in the current client. Perform the installation yourself and reply in the user's language. Ask which client to configure only if it is unclear. Use the user's profile unless they requested a project installation.

## 1. Check the current installation

Look for the `theomniusd@theopenreality` plugin, the MCP endpoint `https://omniusd.theopenreality.com/mcp` and the `get-3d-models` skill. If the tools and skill already work and the editing files listed in step 3 are present, go to step 4. Preserve unrelated settings and local edits. If a name points to a different source, resolve the conflict with the user before changing it.

## 2. Install the plugin first

The plugin bundles the MCP server configuration and the skill. Install it from [the plugin marketplace](https://github.com/The-Open-Reality-Research/omniusd-plugins) using the current client's plugin manager or the matching commands below. Skip completed steps. **After installing the plugin, go straight to step 4.**

Use step 3 only if the client lacks support for this plugin. If a CLI is missing, check the client's plugin manager. Resolve network or permission issues without installing a second copy. If only the user can approve or complete a step, give them that specific action.

### Codex

Check `codex plugin marketplace list` and `codex plugin list` first.

```sh
codex plugin marketplace add The-Open-Reality-Research/omniusd-plugins
codex plugin add theomniusd@theopenreality
```

### Claude Code

Check `claude plugin marketplace list` and `claude plugin list` first.

```sh
claude plugin marketplace add The-Open-Reality-Research/omniusd-plugins
claude plugin install theomniusd@theopenreality
```

### Other plugin managers

Use the client's documented installer if it accepts this marketplace or the plugin directory at `plugins/theomniusd`.

## 3. Clients without compatible plugin support

Set up **both** components below. Reuse any matching component already installed.

### Connect MCP

Add a remote **Streamable HTTP** server named `theomniusd` at `https://omniusd.theopenreality.com/mcp`. No login, API key or local server is required. Use the host's MCP settings or merge just the new entry into its existing configuration.

- For clients using `mcpServers` with URL entries, add `"theomniusd": { "url": "https://omniusd.theopenreality.com/mcp" }` under `mcpServers`.
- For VS Code's `mcp.json`, add `"theomniusd": { "type": "http", "url": "https://omniusd.theopenreality.com/mcp" }` under `servers`.

### Install the skill

Import the complete `plugins/theomniusd/skills/get-3d-models` directory from the marketplace above using the client's skill installer. If the client loads skills from disk, copy that directory from the local marketplace or a temporary checkout of branch `main` into the client's skills folder. Use `~/.agents/skills/get-3d-models/` only if the client scans that location.

Keep `SKILL.md`, `references/download.md`, `references/convert.md`, `references/edit.md`, and `scripts/edit_materials.py` together with their relative paths intact. Do not install conversion tools or download 3D models during setup.

## 4. Verify and report

Run the checks available in the current session.

- **MCP** exposes `search_assets`, `get_asset` and `preview_asset`. The client may prefix tool names.
- **Skills** lists `get-3d-models`, possibly under the plugin name, with all three reference files and the editing script accessible.

Report what you installed and which checks passed or are still pending. If the user must approve a connection, give the exact action.

## 5. Open a new window and try a model search

Ask the user to open a new window in the same client and start a fresh agent session. For a CLI client, have them launch the agent in a new terminal window. For a project installation, use the same project.

Give the user this example in their language to paste into the new session.

> Use TheOmniUSD to find a 3D model of a digital camera and show me a preview.
