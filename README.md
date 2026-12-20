# TheOmniUSD 100k

English · [简体中文](./README.zh-CN.md)

Describe how an object looks or moves to find OpenUSD models with your AI agent. Compare matches in a gallery, then open a 3D preview to inspect the parts.

[Try the microwave preview](https://omniusd.theopenreality.com/viewer/spec_q127956_9d504a7513d0ad17d441?language=en). Move the **Hinge** slider to open the door.

## Let your agent set it up

Copy this message and paste it into the agent you want to use.

```text
Read https://omniusd.theopenreality.com/get-started.md and set up TheOmniUSD for me.
```

Your agent installs the plugin if supported. Otherwise, it connects the MCP server and installs the `get-3d-models` skill separately. [View the setup guide](./get-started.md)

## Try it

> Find three microwaves with two dials and show them side by side.

Select a model in the gallery or open the preview link in your browser. The assistant saves the complete model directory only when you request a download or export. Conversion to GLB, FBX, or OBJ requires compatible local tools.

## Online service and privacy

The plugin sends search terms and model IDs to the MCP service at `https://omniusd.theopenreality.com/mcp`. Leave confidential details out of your searches. When you request a download, your client fetches files directly from ModelScope or Hugging Face.

## License

The [MIT License](./LICENSE) covers the plugin in this repository. The 3D models have separate licenses. Check the license on the source dataset before using a model.
