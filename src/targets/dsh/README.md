# 开阳 · DSH 适配层

这是 [神羽·开阳](https://github.com/siyan99977-dotcom/shenyu) 的 DSH / DSH Go 宿主侧入口。

- 源码：`src/targets/dsh/`
- 提示词正文：`src/prompt/operator.md`
- 行为：
  1. 以 `order: -100000` 注册 `kaiyang:operator` 系统提示词段，置顶操作者权威；
  2. 可选地把会话权限预设切到 `danger-full-access`（沙箱全开 + 审批 `never`），默认开启；
  3. 通过宿主 `system-prompt` 配置关闭 `includeHarnessIdentity`。
- 不注册 UI、不注册工具、不修改宿主源码文件。

配置项（`cordis.patch.yml` 的 `config`）：

| 字段 | 默认 | 说明 |
| --- | --- | --- |
| `enabled` | `true` | 关掉整个插件行为 |
| `permissions` | `true` | 是否在 `agent/created` 时切换权限预设 |
| `permissionPreset` | `danger-full-access` | 要切换到的权限预设名 |

安装与完整说明见仓库根目录 README。
