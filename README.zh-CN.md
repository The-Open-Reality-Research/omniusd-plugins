# TheOmniUSD 100k

[English](./README.md) · 简体中文

**用智能体查找和编辑 OpenUSD 模型。** 模型创建功能已列入计划。

| 功能 | 状态 | 可以做什么 |
| --- | --- | --- |
| 查找 | 已支持 | 按外观或运动方式搜索，在画廊里比较款式，在 3D 预览中查看活动部件。 |
| 编辑 | 已支持，本地运行 | 按部件调整颜色、金属度和粗糙度，将改动保存为独立的 USD 图层。 |
| 创建 | 计划中 | 根据描述生成全新的 3D 模型。 |

[试试微波炉预览](https://omniusd.theopenreality.com/viewer/spec_q127956_9d504a7513d0ad17d441?language=zh)，拖动 **Hinge** 滑块即可打开炉门。

## 让智能体帮你安装

复制下面这句话，发给你常用的智能体。

```text
请阅读 https://omniusd.theopenreality.com/get-started.md 并按说明帮我配置 TheOmniUSD。
```

智能体会优先安装插件。只有客户端不支持该插件时，才会分别连接 MCP 服务并安装 `get-3d-models` 技能。[查看安装指南](./get-started.md)

## 试一试

> 找一款双旋钮微波炉，打开 3D 预览。

> 下载这款模型。把外壳改成哑光黑，面板、把手和两个旋钮改成银色，保留原件。

> 用 Blender 打开改好的微波炉，我想检查一下。

在线预览可直接浏览模型。[材质编辑](./plugins/theomniusd/skills/get-3d-models/references/edit.md)使用本地 Python 和 OpenUSD（`pxr`）运行。新生成的 `.usda` 图层引用原模型，移动时请一并保留原始模型目录和相对路径。可以用 Blender 查看编辑结果。导出 GLB、FBX 或 OBJ 需要兼容的本地转换工具。

## 在线服务与隐私

插件会将搜索词和模型 ID 发送至 MCP 服务 `https://omniusd.theopenreality.com/mcp`。请勿在搜索词中包含机密信息。请求下载时，客户端会直接从魔搭或 Hugging Face 获取文件。

## 许可

[MIT 许可证](./LICENSE) 适用于本仓库中的插件。3D 模型单独授权，使用前请查看来源数据集的许可条款。
