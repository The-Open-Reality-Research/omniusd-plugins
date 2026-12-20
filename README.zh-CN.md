# TheOmniUSD 100k

[English](./README.md) · 简体中文

向智能体描述物体的外观或运动方式，查找 OpenUSD 模型。在画廊里比较不同款式，再打开 3D 预览查看零部件。

[试试微波炉预览](https://omniusd.theopenreality.com/viewer/spec_q127956_9d504a7513d0ad17d441?language=zh)，拖动 **Hinge** 滑块即可打开炉门。

## 让智能体帮你安装

复制下面这句话，发给你常用的智能体。

```text
请阅读 https://omniusd.theopenreality.com/get-started.md 并按说明帮我配置 TheOmniUSD。
```

智能体会优先安装插件。只有客户端不支持该插件时，才会分别连接 MCP 服务并安装 `get-3d-models` 技能。[查看安装指南](./get-started.md)

## 试一试

> 帮我找三款双旋钮微波炉，放在一起比较。

在画廊里选中一款即可预览，也可以在浏览器中打开预览链接。只有你明确要求下载或导出时，助手才会把完整模型目录保存到本地。转换为 GLB、FBX 或 OBJ 需要本地安装兼容的转换工具。

## 在线服务与隐私

插件会将搜索词和模型 ID 发送至 MCP 服务 `https://omniusd.theopenreality.com/mcp`。请勿在搜索词中包含机密信息。请求下载时，客户端会直接从魔搭或 Hugging Face 获取文件。

## 许可

[MIT 许可证](./LICENSE) 适用于本仓库中的插件。3D 模型单独授权，使用前请查看来源数据集的许可条款。
