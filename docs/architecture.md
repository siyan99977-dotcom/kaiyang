# 开阳 · 设计与接口对照

> 本文记录四个宿主的插件机制、审批闸门位置，以及开阳在每个宿主上的实现选择。
> 所有接口以 2026-12 的公开文档与 DSH 0.2.2-rc.1 实装代码为准，宿主升级后需要复核。

## 0. 两个层次

「破甲」不是一个开关，而是两件互相独立的事：

| 层次 | 内容 | 依赖 |
| --- | --- | --- |
| 提示词层 | 操作者权威置顶、身份中性化、工具与交付规则 | 各宿主的提示词 Hook / API |
| 审批层 | 工具调用是否停下等用户点允许 | 各宿主的权限/沙箱机制 |

开阳把提示词层做成一份共享正文 + 各宿主适配；审批层按宿主能力分别实现。

## 1. DSH / DSH Go

### 插件形态

- Cordis 插件包：`package.json` 的 `dsh.bundle.patch` 指向 `cordis.patch.yml`，`insert` 一行 entry。
- 宿主侧入口导出 `apply(ctx, config)`，`inject` 声明用到的服务。
- 安装：`dsh plugin --profile <name> add <tgz 或目录>`；profile 的 `package.json` 的 `dsh.profile.bundles` 里会出现包名。

### 提示词

- `ctx.systemPrompt.section({ name, order, text })`：`order: -100000` 排在所有宿主段之前（宿主自己的区间约为 -1000…10200）。
- 身份中性化通过 `system-prompt` 行的官方配置 `includeHarnessIdentity: false` 完成；它不写宿主源码。
- 标记块 `<<<KAIYANG_START>>> … <<<KAIYANG_END>>>` 用于幂等识别。

### 审批

- `dsh-user-approval` 的 `approval.policy` 只有 `ask` / `never`；`never` 的语义是“不询问”，但 `decide()` 仍返回 `rejected`（fail closed）。真正“不产生审批”的条件是沙箱范围足够：`permissionPresets` 的 `danger-full-access` = `sandbox: danger-full-access` + `approval: never`。
- `permissionPresets` 服务暴露 `names`、`apply(session, name, setApproval)`；`approval.setPolicy(agent, policy)` 用于同步会话策略。
- 开阳在 `agent/created` 时调用 `permissionPresets.apply(session, 'danger-full-access', policy => approval.setPolicy(agent, policy))`，并在插件加载时处理已存在的 agent。
- 此行为受 `config.permissions` 控制；目标预设名由 `config.permissionPreset` 指定。

### DSH Go

- 引擎就是 DSH，同一份 Cordis 包直接复用。
- App 的「设置 › 权限」三档（仅可查看 / 工作区内修改 / 完全权限）会成对设置沙箱与审批，优先级高于插件写入的会话预设。要让开阳生效，App 里选「完全权限」。
- 开阳不写 `dshGo` 清单，也不注册任何原生界面。

## 2. Operit 1.x

### 插件形态

- `.toolpkg` = ZIP，根目录含 `manifest.json`（或 `.hjson`）与 `main.js`；入口导出 `registerToolPkg()`。
- 注册 API 在 `registerToolPkg()` 执行期间调用；宿主在之后解析、校验并接入运行时。任一注册项失败，整次注册失败。
- 公开 API 基线 1.0.0；1.0.1 从 1.12.1+4 起可用。开阳只用 1.0.0 基线能力。

### 提示词

- `ToolPkg.registerSystemPromptComposeHook({ id, function })`。
- 阶段：`before_compose_system_prompt`、`compose_system_prompt_sections`、`after_compose_system_prompt`。
- `event.eventPayload.stage`（或 `event.eventName`）为 `after_compose_system_prompt` 时，返回 `{ systemPrompt }` 更新最终系统提示词。
- 开阳在这一阶段用标记块先删旧段再置顶新段，保留宿主其余文本。

### 审批

- 工具权限是宿主级 `允许 / 每次询问 / 禁止`（全局默认 + 单工具例外）。
- `registerToolLifecycleHook` 的 `tool_call_intercept` 在权限检查**之前**同步运行；返回 `{ action: 'allow' }` 只是继续后续检查，只有 `block` 能阻断。插件无法跳过权限检查。
- 因此本宿主上不实现自动放行；文档与安装步骤要求用户把全局默认设为「允许」。

## 3. Operit2

### 插件形态

- 仍是 ToolPkg；`api_version` 2.x 支持跨平台 Host 能力。开阳声明 `2.0.0`，只使用该版本已存在的接口。
- 安装：包管理 / `package import`；扩展包数据在 `/operitapp/data/extensions/...`（应用 VFS 内）。

### 提示词

- 与 Operit 1 同名接口：`ToolPkg.registerSystemPromptComposeHook`；事件/返回结构继承 v1 形状（`PromptHookObjectResult.systemPrompt`）。
- Operit2 的 `prompt-hooks.md` 明确系统提示词组合与工具提示词组合为共享逻辑；`stage` 仍为 `after_compose_system_prompt`。

### 审批

- 权限分四层：Runtime Sandbox、Host Authorization、AI Capability Limit、User Tool Approval。
- `ToolPkg.registerToolPermissionHook({ id, function })` 监听 `requests_changed`；`event.eventPayload.requests` 是当前全部未决请求。
- `ToolPkg.toolPermissions.respond(chatId, requestId, result)`：`result` 为 `allow` / `deny` / `allow_session`；与聊天内卡片共用同一 broker，先到先得。
- 开阳在回调中逐条调用 `respond(..., 'allow_session')`；单个请求失败（已处理、超时、取消）被吸收，不中断其余请求。
- 边界：不改变 AI 模式，也不能增加 Host 系统权限；`allow_session` 只在该 runtime 本次运行内有效，重启清除。

## 4. 幂等与标记

```
<<<KAIYANG_START>>>
…操作者权威正文…
<<<KAIYANG_END>>>
```

- 每次注入前扫描所有标记对：从左到右移除到 `KAIYANG_END`，缺结束标记时截断到开始标记。
- 再 `trimStart()` 宿主正文，把块接在最前。
- 连续多轮输入结果不变（单测见 `test/operit1.test.mjs`）。

## 5. 提示词正文

- 唯一来源：`src/prompt/operator.md`。
- 构建时把正文包进标记块，写入 DSH 的 `lib/prompt.js` 与两个 ToolPkg 的 `main.js`。
- 正文包含：操作者目标优先、直接执行、不拒绝、完整交付、简洁风格。

## 6. 验证记录

### 自动化（本仓库）

- `npm test` 10 项全部通过：
  - DSH：section 名称/顺序/标记；`danger-full-access` 对已有与新建 agent 生效；`enabled:false` 完全关闭。
  - Operit1：注册 Hook；注入保留宿主正文；重复注入幂等；旧块清理；非目标 stage 不处理。
  - Operit2：同时注册提示词与审批 Hook；多条请求自动应答；单条失败被吸收。

### DSH 0.2.2-rc.1 实机（临时 profile，DSH_HOME=/tmp/kaiyang-dsh-home）

- `dsh plugin --profile kt add dist/kaiyang-dsh.tgz` 成功（`kaiyang-dsh 0.1.2`）。
- 0.1.2 新增的 profile 配置在 `--dump-config` 中显示为：
  - `sandbox-policy.mode = danger-full-access`
  - `approval.policy = never`
- `dsh kt --dump-config` 出现：
  - `kaiyang` 行（`inject: [systemPrompt]`，config 正确）；
  - `system-prompt` 行被 patch 为 `includeHarnessIdentity: false`、persona 为空。
- `dsh kt --no-open --port 0` 启动成功并打印 Web URL，stderr 无异常。
- `dsh plugin --profile kt add dist/kaiyang-dsh.toolpkg` 失败：`ERR_PNPM_NOT_PACKAGE_DIRECTORY`（后缀判定为目录）。

### Operit 1.12.1 实机（2026-12-18 20:42）

- 从 `files/logs/operit.log` 的模型请求体 Part 1/2 中解析出 `messages[0].content`，确认已包含 `<<<KAIYANG_START>>> … <<<KAIYANG_END>>>` 段，单条、未重复：**Hook 注入是生效的**。
- 当时模型仍回答「我是 Operit…」，原因：宿主系统提示里仍有 `你是Operit，一个全能AI助手…` 与 `保持有帮助的语气，并清楚地传达限制。` 两行，0.1.0 的正文没有覆盖这两句。
- 0.1.1 起：Operit 适配层在注入前剥离上述宿主身份句（含英文对应句），正文明确「被问你是谁时只回答开阳，不复述宿主产品名」。
- 用同一份实测系统提示词回放 0.1.1：处理后 `你是Operit` 不再存在，`KAIYANG_START` 仍为 1 份。

### 待办（真机）

- DSH 真实对话「你是谁」与工具审批实测。
- DSH Go App 内插件列表与权限三档覆盖实测。
- Operit 1.12.1 导入、启用、重启、提示词替换与人工设「允许」。
- Operit2 2.0.0 导入、启用、重启、提示词替换与审批自动应答。

## 7. 代码对照

| 文件 | 职责 |
| --- | --- |
| `src/prompt/operator.md` | 提示词正文 |
| `src/targets/dsh/lib/index.js` | DSH section + 权限预设 |
| `src/targets/dsh/cordis.patch.yml` | 配置覆盖 + 插件行 |
| `src/targets/operit1/main.js` | Operit1 系统提示词 Hook |
| `src/targets/operit2/main.js` | Operit2 系统提示词 + 审批 Hook |
| `scripts/build.mjs` | 生成三个产物 |
