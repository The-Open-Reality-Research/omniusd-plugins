# Maintain and release TheOmniUSD

The repository root is the installable plugin. All clients share [`skills/`](./skills/) and [`assets/`](./assets/). The server runs remotely. You can edit and package the plugin with Node.js 22+ and Python 3 without installing npm dependencies.

## Update the plugin

1. Edit the static manifests directly. [`plugin.json`](./plugin.json) defines the plugin ID and release version. Keep the ID stable and let `pnpm release` update the version fields.
2. [`mcp.json`](./mcp.json) declares the Streamable HTTP connection. The `plugin_version` query parameter carries the installed release to the server. Keep the endpoint in sync across [`server.json`](./server.json) and client manifests. Preserve each client's transport syntax. Match the service key in `extensions["com.doubao"].mcpServers` to the server key in `mcp.json`.
3. Edit [the skill](./skills/get-3d-models/SKILL.md) and its references and scripts together. Keep the skill's display metadata. For a standalone copy of the skill, place `mcp.json` next to `SKILL.md` so the helper can find the server. When adding a runtime file, include it in the ZIP allowlist in [`scripts/package.mjs`](./scripts/package.mjs).
4. Run the checks below. Commit the edited files together. Git ignores `dist/`.

| Command | Purpose |
| --- | --- |
| `npm run check` | Validate the checked-in manifests and paths without rewriting files. |
| `npm test` | Run the automated checks and tests. |
| `npm run bundle` | Write `theomniusd.zip` and `SHA256SUMS` to `dist/`. |
| `pnpm release --dry-run` or `npm run release -- --dry-run` | Test, package and verify the current version offline. Only `dist/` changes. |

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

Start on `main` with a clean working tree and Git push access to `origin`. Run this command in the repository root with Node.js 22+, Python 3 and pnpm installed.

```sh
pnpm release
```

1. Choose `patch`, `minor`, `major` or enter a higher `X.Y.Z`. For the first release, choose `current` to publish the existing version. This option requires an unused tag.
2. Confirm the version. The command synchronizes the release fields and all MCP URLs, including `mcp.json`. It runs tests, builds the ZIP and checks its digest. Coordinate the server deployment with the same version.
3. If the version changed, the command commits the update. It pushes `main` and the matching tag (for example, `v1.0.0`) atomically. GitHub accepts both updates or neither.
4. The tag starts the [release workflow](./.github/workflows/release.yml). It tests and packages the tagged commit, uploads both files to a draft, verifies their sizes and SHA-256 digests, then publishes the draft as [Latest](https://github.com/TheOpenReality/omniusd-plugins/releases/latest).

Keep `main` at the tagged commit until publication completes. If an upload is interrupted, rerun the same job in [Actions](https://github.com/TheOpenReality/omniusd-plugins/actions/workflows/release.yml). Keep the tag on its original commit. The workflow fills in missing files without overwriting existing ones. Inspect any unexpected file, mismatched digest or conflicting draft on GitHub before retrying.

If you publish a release in GitHub's web interface, use the exact `vX.Y.Z` tag matching the manifests. The workflow checks the tagged commit and adds any missing assets to that release. For immutable releases, use `pnpm release` so both files are attached before publication.

### Manual fallback

If Actions is unavailable, use a clean checkout matching GitHub's current `main` and sign in to [GitHub CLI](https://cli.github.com/manual/gh_release_create) with write access. Run `pnpm release --draft` to upload a draft for inspection. Run `pnpm release --publish` to create or finish a matching draft and publish it. Both use the version already in the manifests.

## Installation guide

Both READMEs link to the [setup guide](https://omniusd.theopenreality.com/get-started.md) and include a copyable installation prompt. To update installation or verification steps, edit `public/get-started.md` in the companion `omniusd-agent-plugin-server` repository and redeploy that service.
