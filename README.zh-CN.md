# TheOmniUSD 100k

[English](./README.md) · 简体中文

在 Codex 或 Claude Code 中描述物体的外观或运动方式，查找 OpenUSD 模型。在画廊里比较不同款式，再打开 3D 预览查看零部件。

[试试微波炉预览](https://omniusd.theopenreality.com/viewer/spec_q127956_9d504a7513d0ad17d441?language=zh)，拖动 **Hinge** 滑块即可打开炉门。

## 安装

在终端运行与你的客户端对应的命令，然后打开新会话。

### Codex

```sh
codex plugin marketplace add The-Open-Reality-Research/omniusd-plugins && codex plugin add theomniusd@theopenreality
```

### Claude Code

```sh
claude plugin marketplace add The-Open-Reality-Research/omniusd-plugins && claude plugin install theomniusd@theopenreality
```

## 试一试

> 帮我找三款双旋钮微波炉，放在一起比较。

在画廊里选中一款即可预览，也可以在浏览器中打开预览链接。只有你明确要求下载或导出时，助手才会把完整模型目录保存到本地。转换为 GLB、FBX 或 OBJ 需要本地安装兼容的转换工具。

## 在线服务与隐私

插件会将搜索词和模型 ID 发送至[在线 MCP 服务](https://omniusd.theopenreality.com/)，服务地址为 `https://omniusd.theopenreality.com/mcp`。请勿在搜索词中包含机密信息。请求下载时，客户端会直接从魔搭或 Hugging Face 获取文件。

## 许可

[MIT 许可证](./LICENSE) 适用于本仓库中的插件。3D 模型单独授权，使用前请查看来源数据集的许可条款。
