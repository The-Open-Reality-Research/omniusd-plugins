# Maintain and release TheOmniUSD

The repository root is the installable plugin. All clients share [`skills/`](./skills/) and [`assets/`](./assets/). The server runs remotely. You can edit and package the plugin with Node.js 22+ and Python 3 without installing npm dependencies.

## Update the plugin

1. Edit the static manifests directly. [`plugin.json`](./plugin.json) defines the plugin ID and release version. Keep the ID stable. Match the release version in `package.json`, `server.json`, the client manifests and the Claude catalog's `metadata.version`. For example, version `1.0.0` produces the tag `v1.0.0`.
2. [`mcp.json`](./mcp.json) declares the Streamable HTTP connection. Keep its endpoint in sync with the remote server metadata in [`server.json`](./server.json) and any client manifest that includes the URL. Preserve each client's transport syntax. Match the service key in `extensions["com.doubao"].mcpServers` to the server key in `mcp.json`.
3. Edit [the skill](./skills/get-3d-models/SKILL.md) and its references and scripts together. Keep the skill's display metadata. For a standalone copy of the skill, place `mcp.json` next to `SKILL.md` so the helper can find the server. When adding a runtime file, include it in the ZIP allowlist in [`scripts/package.mjs`](./scripts/package.mjs).
4. Run the checks below. Commit the edited files together. Git ignores `dist/`.

| Command | Purpose |
| --- | --- |
| `npm run check` | Validate the checked-in manifests and paths without rewriting files. |
| `npm test` | Run the automated checks and tests. |
| `npm run bundle` | Write `theomniusd.zip` and `SHA256SUMS` to `dist/`. |
| `npm run release` | Preview a release offline, including tests, packaging and checksum verification. |

## Marketplace catalogs

Both catalogs point to `./`. A client can also install the root directly when it supports the package format.

| Catalog | Entry |
| --- | --- |
| [`.agents/plugins/marketplace.json`](./.agents/plugins/marketplace.json) | Codex uses `source.source` set to `local` and `source.path` set to `./`. |
| [`.claude-plugin/marketplace.json`](./.claude-plugin/marketplace.json) | Claude Code uses the string `source` set to `./`. Keep the HTTP server in [`.claude-plugin/plugin.json`](./.claude-plugin/plugin.json) so direct installs and marketplace installs use the same connection. |

Maintain the [Codex](./.codex-plugin/plugin.json), [Cursor](./.cursor-plugin/plugin.json), [Copilot](./.github/plugin/plugin.json), [Kimi Code](./.kimi-plugin/plugin.json) and [Gemini CLI](./gemini-extension.json) manifests alongside the standard files. Pi uses [`package.json`](./package.json) to find the skill and [session extension](./pi-extension/index.mjs).

## Release package

Publish one ZIP targeting the [Agent Plugins](https://agent-plugins.org/) 1.0.0 [plugin](https://agent-plugins.org/schemas/1.0.0/plugin.schema.json) and [MCP](https://agent-plugins.org/schemas/1.0.0/mcp.schema.json) schemas. Keep client-specific manifests and marketplace catalogs in the repository for clients that install from GitHub or a local checkout. Exclude them from the ZIP.

| Release asset | Contents |
| --- | --- |
| `theomniusd.zip` | Root-level `plugin.json`, `mcp.json` and `LICENSE`, plus `assets/icon.jpg` and the complete `skills/get-3d-models/` directory. |
| `SHA256SUMS` | SHA-256 digest of `theomniusd.zip`. Run `shasum -a 256 -c SHA256SUMS` in the download folder. |

## GitHub Releases

[GitHub CLI](https://cli.github.com/manual/gh_release_create) is needed for remote modes. Sign in to GitHub.com with write access to the repository. A local preview can run without GitHub access or a clean working tree.

```sh
npm run release
```

This checks the hand-written catalogs and portable manifests, tests the tag and package, builds the ZIP and verifies its checksum. It does not commit, push or contact GitHub. `npm run release -- --dry-run` is equivalent.

After review, commit the changes and push them to `main`. The following optional command uploads a draft and leaves it unpublished for inspection.

```sh
npm run release -- --draft
```

To create and publish a release in one step, or to finish the matching draft, run the publishing command.

```sh
npm run release -- --publish
```

Both remote modes require a clean checkout matching the current GitHub `main` commit. The script pins the draft to that commit. It checks an existing tag before reuse and lets GitHub create a missing tag at publication. It verifies every uploaded file against its size and SHA-256 digest before making the release Latest. It never replaces a published version or clobbers an asset. Retry an interrupted upload from the same clean checkout. An unexpected file, digest mismatch or draft targeting another commit requires inspection on GitHub.

The [Latest download links](https://docs.github.com/en/repositories/releasing-projects-on-github/linking-to-releases) start working after the first published release. Keep asset names stable. The [CI workflow](./.github/workflows/test.yml) only tests and packages changes. Publishing a release does not list a plugin in a third-party store.

## Installation guide

Both READMEs link to the [setup guide](https://omniusd.theopenreality.com/get-started.md) and include a copyable installation prompt. To update installation or verification steps, edit `public/get-started.md` in the companion `omniusd-agent-plugin-server` repository and redeploy that service.
