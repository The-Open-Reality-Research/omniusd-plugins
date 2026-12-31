<h1 align="center">
  <a href="https://omniusd.theopenreality.com/viewer/spec_q127956_9d504a7513d0ad17d441?language=en">
    <img src="./docs/images/agent-plugin.jpg" width="100%" alt="TheOmniUSD 100k · OpenUSD Agent Plugin">
  </a>
</h1>

<p align="center">
  <strong>TheOmniUSD is a standard <a href="https://agent-plugins.org/">Agent Plugin</a> for OpenUSD.</strong><br>
  Find models by how they move, preview them in 3D and edit materials locally.
</p>

<p align="center">
  <a href="https://omniusd.theopenreality.com/get-started.md">Install</a> ·
  <a href="https://github.com/TheOpenReality/omniusd-plugins/releases/latest">Latest release</a> ·
  <a href="https://omniusd.theopenreality.com/viewer/spec_q127956_9d504a7513d0ad17d441?language=en">3D demo</a> ·
  <a href="https://github.com/TheOpenReality/TheOmniUSD">Dataset</a> ·
  <a href="./README.zh-CN.md">简体中文</a>
</p>

## Quick start

Send this prompt to your AI agent to install the plugin.

```text
Follow https://omniusd.theopenreality.com/get-started.md to install TheOmniUSD for this client and verify the skill and MCP tools.
```

## Example workflow

> Find a microwave with two dials, a left-hinged door and a removable glass turntable. Show me a 3D preview first.

![Workflow from model search to joint preview, download on request and a separate material layer.](./docs/images/workflow.svg)

**01&nbsp;&nbsp; Search**<br>
Your agent searches by appearance and motion with `search_assets` and checks thumbnails with `get_asset`. [Compare a side-hinged microwave with a drop-down model](https://omniusd.theopenreality.com/viewer/gallery?items=spec_q127956_9d504a7513d0ad17d441.modelscope.master,spec_q127956_467d48d755908529841c.modelscope.master&language=en).

**02&nbsp;&nbsp; Preview**<br>
`preview_asset` opens an interactive viewer. [Try the microwave](https://omniusd.theopenreality.com/viewer/spec_q127956_9d504a7513d0ad17d441?language=en) and drag the door to check which way it swings. You can stop here without saving a local copy.

> Download this one. Make the shell and door satin black. Give the control panel, handle and both dials a silver finish. Keep the original.

**03&nbsp;&nbsp; Download**<br>
Once you ask, your agent [downloads the model package](./skills/get-3d-models/references/download.md) from ModelScope or Hugging Face, preserving the relative paths between the `.usdc` entry point, textures and other files.

**04&nbsp;&nbsp; Edit materials**<br>
The [local material editor](./skills/get-3d-models/references/edit.md) saves the changes to a separate `.usda` layer. Import that layer into Blender to see the black and silver finish. The layer references the original model, so keep their relative paths intact.

[Compare the original and edited finishes ↗](https://theopenreality.github.io/TheOmniUSD/#material-editor)

## FAQ

**What does 100k mean?**<br>
[TheOmniUSD’s modeling plan](https://github.com/TheOpenReality/TheOmniUSD#readme) covers **100,000 structural variants**. A side-hinged door and a drop-down door count as different designs. Repainting a door keeps the same design.

**What do I need to install?**<br>
You can preview models in a browser. Material edits require local Python and OpenUSD (`pxr`). [Exporting GLB, FBX or OBJ](./skills/get-3d-models/references/convert.md) requires a compatible converter. Keep the OpenUSD source for joints and physics data that may be lost on export.

**Can I generate a new model from a prompt?**<br>
Creation is on the roadmap. Today you can find existing models, inspect joint motion and edit materials. Use a simulator to test gravity or collisions.

## Privacy

- **Search and preview.** Your client sends the plugin version to `https://omniusd.theopenreality.com/mcp` via `plugin_version`. If the version is missing or mismatched, the server instructs the agent to reinstall and verify the matching version. Searches send search terms, filters and model IDs. Previews also send the viewer language (`zh` or `en`). The service uses IP addresses to limit request rates. Keep confidential details out of searches.
- **Model files.** Even without a full download, the viewer loads thumbnails, USD layers and textures. Your browser or client may request these files directly from ModelScope, Hugging Face or their content delivery networks. These providers can see the requesting IP address and file path.
- **Local edits.** The material editor reads your model and writes a separate layer locally. It does not upload either file. Your AI client may process prompts and tool output, including file paths and material names, under its own privacy policy.

[Report a security issue privately](./SECURITY.md)

## Development and releases

The repository root is the plugin. Use the repository for installations that need [client-specific manifests or marketplace catalogs](./CONTRIBUTING.md#marketplace-catalogs). [`plugin.json`](./plugin.json) sets the release version.

With Node.js 22+, Python 3 and pnpm, run `pnpm release --dry-run` to test and build the current version offline. The Agent Plugins 1.0.0 package (`theomniusd.zip`) and checksum file (`SHA256SUMS`) go in `dist/`.

To [publish a release](./CONTRIBUTING.md#github-releases), run `pnpm release` from a clean `main` checkout. Choose a version and confirm. The command updates the manifests, runs checks and pushes `main` and the version tag together. GitHub Actions publishes the release with both files attached.

## License

**Plugin code** is available under the [MIT License](./LICENSE). Models and textures have their own terms.

**TheOmniUSD-100k models**, including the microwave above, are listed on [ModelScope](https://www.modelscope.cn/datasets/TheOpenReality/TheOmniUSD-100k) under [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/). You can edit a model locally for noncommercial purposes. When sharing the original noncommercially, credit the creator, retain the supplied notices and link to the source and license. This license does not grant permission for commercial use or public sharing of adaptations.

For a specific model, ask your agent for its source and license. Check the dataset page and the notices in the downloaded package for that revision. Saving a separate layer or converting formats does not expand your rights.
