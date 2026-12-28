# dsh-subagent-delegation-routes

一个 DeepSeek Harness（DSH）Web/Desktop 插件：在**会话面板**里增加「委派路由」分栏，列出当前会话每个直属子代理**实际使用的模型路由**。

每行显示子代理的委派描述，以及它自己最近一次模型请求实际使用的 `provider/model`（有推理档位时追加 ` · 档位`）。分栏标题显示数量徽章；正在响应的子代理置顶，折叠态只显示响应中的子代理（最多 4 条），底部可「展开 / 收起」查看全部（其余按创建时间从新到旧）。

## 特性

- 显示每个子代理实际请求的 `provider`、`model`、`reasoningEffort`
- 标题右侧显示直属子代理数量徽章（跳过外部任务）
- 正在响应的子代理置顶；折叠态只显示响应中的（最多 4 条）
- 「展开 / 收起」查看全部：响应中的在前，其余按创建时间从新到旧
- 路由行使用会话面板统一行样式（28px、图标列、正文和尾部对齐内置分栏）
- 响应中的子代理图标高亮，其余图标为弱化色
- 自适应中英文界面
- 只读，不写入任何会话数据

## 前置要求

- DeepSeek Harness `0.4.0-rc.1` 或更新版本（`engines.dsh: ^0.4.0-rc.1`；使用会话面板的 `conversation.session.panel.section` 扩展点）

## 安装

把本仓库克隆到本地，然后在 DSH 的 Plugins 面板中添加该本地目录（或通过 `plugin_manager` 以本地 bundle 安装）：

```powershell
git clone https://github.com/asd-555555/dsh-subagent-delegation-routes.git
```

安装后打开一个会话，打开会话面板即可看到「委派路由」分栏。

## 显示说明

| 列 | 内容 |
| --- | --- |
| 行标题 | 子代理的委派描述；没有描述时退回名字，再退回会话 ID |
| 路由 | `模型`；provider 与主会话不同时显示 `provider/模型`；有推理档位时追加 ` · 档位` |

没有发出过模型请求的子代理显示「尚无请求」。

## 数据来源

- 子代理清单：主会话的 `subagentCatalog` 投影（只列直属子代理）。
- 每个子代理的路由：优先读它自己的 `modelSelection` 投影；没打开过子会话完整投影时，退回读会话列表行摘要里的 `projectionValues.modelSelection`。
- 插件不新增任何 Host API。

## 已知限制

- 只能看到已发过请求的路由。
- 显示的是**实际路由**，不是调用时声明的参数；要核对声明值，请展开主对话里的 `subagent` 工具卡。
- 只列直属子代理。
- 只读，点击行不会跳转。

## 开发与验证

```powershell
$env:ELECTRON_RUN_AS_NODE = '1'
& $env:DSH_NODE_EXECUTABLE scripts/verify.mjs
```

更多实现细节见 [docs/DETAIL.md](docs/DETAIL.md)。

## 版本

- **v0.3.0**：适配 DSH 0.4.0，路由行迁移到面板统一行标记（`data-session-panel-row` / `data-row-part`），折叠控件改用官方 `conversation.session.panel.fold` 工厂。
- **v0.2.4**：正在响应的子代理置顶；折叠态只显示响应中的，展开显示全部（倒序）。
- **v0.2.3**：修正计数徽章位置，使其紧跟分栏标题（与内置分栏一致）。
- **v0.2.2**：新增计数徽章与「展开 / 收起」折叠控制。
- **v0.2.1**：修复子代理路由全部显示「尚无请求」。
- **v0.2.0**：迁移到 DSH 0.3.0 会话面板分栏。
- **v0.1.0**：首个版本。
