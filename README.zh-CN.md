<h1 align="center">
  <a href="https://omniusd.theopenreality.com/viewer/spec_q127956_9d504a7513d0ad17d441?language=zh">
    <img src="./docs/images/agent-plugin.jpg" width="100%" alt="TheOmniUSD 100k · OpenUSD 智能体插件">
  </a>
</h1>

<p align="center">
  <strong>TheOmniUSD 是面向 OpenUSD 的标准 <a href="https://agent-plugins.org/">Agent Plugin</a>。</strong><br>
  按部件的运动方式查找模型，在线预览，在本地修改材质。
</p>

<p align="center">
  <a href="https://omniusd.theopenreality.com/get-started.md">安装指南</a> ·
  <a href="https://github.com/TheOpenReality/omniusd-plugins/releases/latest">最新版本</a> ·
  <a href="https://omniusd.theopenreality.com/viewer/spec_q127956_9d504a7513d0ad17d441?language=zh">3D 演示</a> ·
  <a href="https://github.com/TheOpenReality/TheOmniUSD">数据集</a> ·
  <a href="./README.md">English</a>
</p>

## 快速开始

把下面这段话发给你的 AI Agent，让它帮你安装插件。

```text
请按 https://omniusd.theopenreality.com/get-started.md 为当前客户端安装 TheOmniUSD，并验证技能和 MCP 工具。
```

## 从查找模型到修改材质

> 找一台双旋钮微波炉，门轴在左边，玻璃转盘可以取下来。先给我看 3D 预览。

![操作流程：查找模型，预览关节，确认后下载原件，编辑材质并另存 USD 图层。](./docs/images/workflow.zh-CN.svg)

**01　查找模型**<br>
智能体用 `search_assets` 按外观和运动方式搜索，用 `get_asset` 查看缩略图。[并排看看侧开门和下拉门两款微波炉](https://omniusd.theopenreality.com/viewer/gallery?items=spec_q127956_9d504a7513d0ad17d441.modelscope.master,spec_q127956_467d48d755908529841c.modelscope.master&language=zh)。

**02　预览关节**<br>
`preview_asset` 打开交互式预览。[试试这台微波炉](https://omniusd.theopenreality.com/viewer/spec_q127956_9d504a7513d0ad17d441?language=zh)，拖动炉门，看看门轴在哪一侧。预览时不会保存整个模型包。

> 下载这台。把外壳和炉门改成哑光黑，控制面板、把手和两个旋钮改成银色。保留原件。

**03　下载原件**<br>
收到下载请求后，智能体从魔搭或 Hugging Face 获取[完整模型包](./skills/get-3d-models/references/download.md)，保留 `.usdc` 入口文件、贴图和其他依赖文件的相对路径。

**04　编辑材质**<br>
智能体在本地按部件[修改材质](./skills/get-3d-models/references/edit.md)，把改动写进独立的 `.usda` 图层。用 Blender 导入这个图层即可查看黑银配色。图层引用原模型，移动时请保留两者的相对路径。

[对比原版和黑银配色 ↗](https://theopenreality.github.io/TheOmniUSD/#material-editor)

## 常见问题

**100k 代表什么？**<br>
[TheOmniUSD 的建模计划](https://github.com/TheOpenReality/TheOmniUSD#readme)涵盖 **10 万个结构变体**。例如，侧开门和下拉门是两种结构。给同一扇门换色仍算同一款。

**需要安装什么软件？**<br>
用浏览器就能预览。材质编辑需要本地 Python 和 OpenUSD（`pxr`）。[导出 GLB、FBX 或 OBJ](./skills/get-3d-models/references/convert.md) 需要兼容的转换工具。导出后可能丢失关节和物理属性，建议保留 OpenUSD 源文件。

**能根据描述创建新模型吗？**<br>
创建功能已列入计划。目前可以查找现有模型、查看部件的活动范围并编辑材质。验证重力或碰撞效果需要在仿真环境中进行。

## 隐私说明

- **搜索与预览**　客户端通过 `plugin_version` 向 `https://omniusd.theopenreality.com/mcp` 传递插件版本。版本缺失或不一致时，服务端会指示智能体重装匹配版本并验证。搜索会发送搜索词、筛选条件和模型 ID，预览还会发送界面语言（`zh` 或 `en`）。服务端按 IP 地址限制请求频率。请勿在搜索词中包含机密信息。
- **模型文件**　即使不下载完整模型包，预览器也会加载缩略图、USD 图层和贴图。浏览器或客户端可能直接向魔搭、Hugging Face 或其内容分发网络（CDN）请求这些文件。相关服务商可以看到请求方的 IP 地址和文件路径。
- **本地编辑**　材质编辑脚本在本地读取模型并另存图层，不会上传原件或编辑结果。你使用的 AI 客户端可能会按其隐私政策处理对话和工具输出，包括文件路径和材质名称。

[私下报告安全问题](./SECURITY.md#安全报告)

## 开发与发布

仓库根目录就是插件目录。需要[客户端专用清单或市场索引](./CONTRIBUTING.md#marketplace-catalogs)时，请从仓库安装。发布版本以 [`plugin.json`](./plugin.json) 为准。

准备好 Node.js 22+、Python 3 和 pnpm 后，运行 `pnpm release --dry-run` 即可离线测试并打包当前版本。`dist/` 中会生成符合 Agent Plugins 1.0.0 规范的插件包 `theomniusd.zip` 和校验文件 `SHA256SUMS`。

[正式发布](./CONTRIBUTING.md#github-releases)时，先在 `main` 分支提交所有改动，再运行 `pnpm release`。选好版本并确认后，脚本会同步各份清单的版本号，检查通过后一起推送 `main` 和版本标签。GitHub Actions 会自动打包并发布带有这两个附件的 Release。

## 许可

**插件代码**采用 [MIT 许可证](./LICENSE)。模型和贴图另有许可条款。

**TheOmniUSD-100k 模型**（包括上面的微波炉示例）在[魔搭数据集页面](https://www.modelscope.cn/datasets/TheOpenReality/TheOmniUSD-100k)标注的许可为 [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/)。你可以出于非商业目的在本地修改模型。非商业分享原件时，请注明作者，保留随附声明，并附上来源和许可链接。该许可未授权商业使用或公开分享改编作品。

要核对某个模型的许可，可以请智能体提供来源和许可信息，再查看对应版本的数据集页面和模型包内的声明。单独保存图层或转换格式不会扩大授权范围。
