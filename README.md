# TheOmniUSD 100k

English · [简体中文](./README.zh-CN.md)

Search for OpenUSD models in Codex or Claude Code by describing how they look or move. Compare matches in a gallery, then open a 3D preview to inspect the parts.

[Try the microwave preview](https://omniusd.theopenreality.com/viewer/spec_q127956_9d504a7513d0ad17d441?language=en). Move the **Hinge** slider to open the door.

## Install

Run the command for your client in a terminal, then start a new chat.

### Codex

```sh
codex plugin marketplace add The-Open-Reality-Research/omniusd-plugins && codex plugin add theomniusd@theopenreality
```

### Claude Code

```sh
claude plugin marketplace add The-Open-Reality-Research/omniusd-plugins && claude plugin install theomniusd@theopenreality
```

## Try it

> Find three microwaves with two dials and show them side by side.

Select a model in the gallery or open the preview link in your browser. The assistant saves the complete model directory only when you request a download or export. Conversion to GLB, FBX, or OBJ requires compatible local tools.

## Online service and privacy

The plugin sends search terms and model IDs to the [hosted MCP service](https://omniusd.theopenreality.com/) at `https://omniusd.theopenreality.com/mcp`. Leave confidential details out of your searches. When you request a download, your client fetches files directly from ModelScope or Hugging Face.

## License

The [MIT License](./LICENSE) covers the plugin in this repository. The 3D models have separate licenses. Check the license on the source dataset before using a model.
