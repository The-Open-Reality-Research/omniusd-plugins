# TheOmniUSD 100k

English · [简体中文](./README.zh-CN.md)

**Find and edit OpenUSD models with your AI agent.** Model creation is on the roadmap.

| Capability | Availability | What you can do |
| --- | --- | --- |
| Find | Available | Search by appearance or motion, compare matches, and inspect moving parts in 3D. |
| Edit | Available locally | Change a part’s color, metallic finish, or roughness and save a separate USD layer. |
| Create | Planned | Generate a new 3D model from a description. |

[Try the microwave preview](https://omniusd.theopenreality.com/viewer/spec_q127956_9d504a7513d0ad17d441?language=en). Move the **Hinge** slider to open the door.

## Let your agent set it up

Copy this message and paste it into the agent you want to use.

```text
Read https://omniusd.theopenreality.com/get-started.md and set up TheOmniUSD for me.
```

Your agent installs the plugin if supported. Otherwise, it connects the MCP server and installs the `get-3d-models` skill separately. [View the setup guide](./get-started.md)

## Try it

> Find a two-dial microwave and show me a 3D preview.

> Download this model. Give it a satin black body, a silver control panel, a silver handle, and two silver dials. Keep the original.

> Open the edited model in Blender so I can inspect it.

Browsing uses the online viewer. [Material editing](./plugins/theomniusd/skills/get-3d-models/references/edit.md) runs locally with Python and OpenUSD (`pxr`). The new `.usda` layer references the original model. Keep the layer and package together. Blender is optional for inspection. Exporting to GLB, FBX, or OBJ requires a compatible local converter.

## Online service and privacy

The plugin sends search terms and model IDs to the MCP service at `https://omniusd.theopenreality.com/mcp`. Leave confidential details out of your searches. When you request a download, your client fetches files directly from ModelScope or Hugging Face.

## License

The [MIT License](./LICENSE) covers the plugin in this repository. The 3D models have separate licenses. Check the license on the source dataset before using a model.
