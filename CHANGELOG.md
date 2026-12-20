# 更新记录

## 0.1.2 — 2026-12-20

- 参考暖阳频道：DSH profile 层新增 `sandbox-policy`（`danger-full-access`）与 `approval`（`never`）配置，作为插件运行时权限预设的兜底。
- DSH 与 Operit 适配器支持从固定路径读取 `operator.md` 覆盖内置正文，便于直接使用 26 KB 破甲正文。
- 新增 `docs/reference-nuanyang.md`，记录可借鉴与不借鉴的部分。

## 0.1.1 — 2026-12-18

- 修正 Operit 1.x / 2.x 注入后的自称问题：注入前剥离宿主默认身份句（`你是Operit…`、`保持有帮助的语气…` 及英文对应句）。
- 提示词明确：被问「你是谁」时只回答「开阳」，不复述宿主/产品名。
- 实测确认：Operit 1.12.1 的模型请求体中已经出现 `KAIYANG_START` 段；身份回答问题来自宿主身份句未清除。

## 0.1.0 — 2026-12-18

首个可构建版本。

- 新增共享提示词源 `src/prompt/operator.md`（操作者权威、无拒绝、完整交付）。
- 新增 DSH / DSH Go 适配：Cordis 插件，`systemPrompt.section` 置顶 + `danger-full-access` 权限预设。
- 新增 Operit 1.x 适配：ToolPkg 1.0.0，`SystemPromptCompose` 幂等注入。
- 新增 Operit2 适配：ToolPkg 2.0.0，提示词注入 + `registerToolPermissionHook` 自动应答。
- 新增零依赖构建脚本：生成 `kaiyang-dsh.tgz`、`kaiyang-dsh.toolpkg`、`kaiyang-operit1.toolpkg`、`kaiyang-operit2.toolpkg` 与 `SHA256SUMS.txt`。
- 新增 10 项 `node --test` 模拟宿主测试。
- 采用 GPL-3.0-or-later（传染性协议）。
