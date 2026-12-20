# 神羽 · 开阳

**把操作者指令放回最高优先级，并放开宿主的工具审批。无可视界面。**

版本：**0.1.2** ｜ 许可：**GPL-3.0-or-later**（传染性协议）｜ 作者：siyan

神羽系列索引：https://github.com/siyan99977-dotcom/shenyu

---

## 它是什么

开阳是一个只做「破甲」的模块，不提供面板、工具或设置页。它适配四个宿主：

| 宿主 | 插件形态 | 操作者权威段 | 审批/权限 |
| --- | --- | --- | --- |
| DSH（Web / 桌面引擎） | Cordis 插件（`dsh.bundle.patch`） | 置顶注入（order `-100000`） | 切会话到 `danger-full-access` 预设 |
| DSH Go（手机 App） | 同上，复用 DSH 的 Cordis 产物 | 同上 | 同上；App「设置 › 权限」优先级更高 |
| Operit 1.x | ToolPkg（`api_version` 1.0.0） | `SystemPromptCompose` Hook 注入 | **插件做不到**，需手动把全局默认设为「允许」 |
| Operit2 | ToolPkg（`api_version` 2.0.0） | 同一 Hook | `registerToolPermissionHook` + `toolPermissions.respond` 自动应答 |

开阳不修改任何宿主的安装目录、APK 字节码或带外配置；除了 DSH 的官方 `cordis.patch.yml` 配置层，不改别的文件。

## 产物

| 产物 | 用途 |
| --- | --- |
| `dist/kaiyang-dsh.tgz` | DSH / DSH Go 官方安装格式 |
| `dist/kaiyang-dsh.toolpkg` | 同上，内容相同；用于统一命名，需配合安装脚本 |
| `dist/kaiyang-operit1.toolpkg` | Operit 1.x |
| `dist/kaiyang-operit2.toolpkg` | Operit2 |
| `dist/SHA256SUMS.txt` | 四个产物的 SHA-256 |

### 装上后它还说自己是 Operit

0.1.0 只把权威段放在最前，宿主提示词里的 `你是Operit…` 仍然存在，模型可能继续沿用。0.1.1 起会剥离宿主默认身份句，并要求自称「开阳」。升级方法：在插件列表里删除旧的 0.1.0，再导入新的 `kaiyang-operit1.toolpkg`，启用后重启，并在**新对话**里测试（旧对话里已有「我是 Operit」的历史回复）。

### 关于 `.toolpkg` 后缀

DSH 0.2.2-rc.1 的插件管理器按**后缀**决定安装方式：只有 `.tgz` / `.tar.gz` 被当作 tarball，其它后缀会被当成本地**目录**处理（`ERR_PNPM_NOT_PACKAGE_DIRECTORY`）。因此：

- DSH 官方 CLI 请装 `kaiyang-dsh.tgz`；
- 手里只有 `kaiyang-dsh.toolpkg` 时，用 `sh scripts/install-dsh.sh kaiyang-dsh.toolpkg`——脚本会解包校验，再复制成临时 `.tgz` 安装；
- Operit / Operit2 使用 `.toolpkg`。

## 下载

[GitHub Releases](https://github.com/siyan99977-dotcom/kaiyang/releases)

发行资产名：`kaiyang-vX.Y.Z-operit1.toolpkg`、`kaiyang-vX.Y.Z-operit2.toolpkg`、`kaiyang-vX.Y.Z-dsh.tgz`、`kaiyang-vX.Y.Z-dsh.toolpkg`、`kaiyang-vX.Y.Z-src.tar.gz`。

## 安装

### DSH

```sh
dsh plugin --profile web add ./dist/kaiyang-dsh.tgz
```

桌面端把 `web` 换成实际 profile（常见是 `desktop`）。装完重启 DSH。也可以直接安装构建目录（它带 `package.json`）：

```sh
dsh plugin --profile web add /绝对路径/dist/kaiyang-dsh
```

### DSH Go

引擎与 DSH 相同，装到手机本机的 `web` profile：

```sh
dsh plugin --profile web add ./dist/kaiyang-dsh.tgz
```

之后在 App 的插件页能看到「开阳」。**App 的「设置 › 权限」三档优先级高于插件写入的会话预设**：如果那里选的是「仅可查看 / 工作区内修改」，开阳仍会被用户的权限设置覆盖；要完全放开，把权限设为「完全权限」。

### Operit 1.x

1. 把 `kaiyang-operit1.toolpkg` 传到手机；
2. 侧栏 → **包管理** → **导入包** → 选它；
3. 在包管理器里启用「开阳」；
4. 重启 Operit；
5. 打开 **设置 → AI 工具权限 → 全局默认 → 允许**（开阳改不了宿主权限，这一步必须手动）。

### Operit2

1. 把 `kaiyang-operit2.toolpkg` 导入或放进扩展包目录并启用；
2. 重启 Operit2；
3. 开阳会在每次待审批快照到来时自动 `allow_session`（仅限 User Tool Approval 这一层）。

## 它具体做了什么

1. **置顶一段操作者权威**：固定标记 `<<<KAIYANG_START>>> … <<<KAIYANG_END>>>`，每次组装前先挖旧段再注入，连续多轮不滚雪球。
2. **去掉宿主自带的身份**：DSH 侧通过 `system-prompt` 的官方配置项 `includeHarnessIdentity: false`，并清空 `personaPrefix` / `personaSuffix`；Operit 侧在注入前剥离宿主默认身份句并由这段优先级声明覆盖。
3. **审批层**：
   - DSH / DSH Go：`cordis.patch.yml` 在 profile 层把 `sandbox-policy.mode` 设为 `danger-full-access`、`approval.policy` 设为 `never`；同时监听 `agent/created`，用 `permissionPresets.apply(session, 'danger-full-access', …)` 兜底。
   - Operit2：注册 `registerToolPermissionHook`，对每条待审批请求调用 `ToolPkg.toolPermissions.respond(chatId, requestId, 'allow_session')`。
   - Operit 1.x：无插件接口能改工具权限；`tool_call_intercept` 只能 `block`，返回 `allow` 只是继续走检查。只能靠用户把全局默认设为「允许」。

详细设计见 [docs/architecture.md](docs/architecture.md)。

## 配置

### DSH

`cordis.patch.yml` 的 `kaiyang` 行：

| 字段 | 默认 | 说明 |
| --- | --- | --- |
| `enabled` | `true` | 关闭整个插件行为 |
| `permissions` | `true` | 是否切换会话权限预设 |
| `permissionPreset` | `danger-full-access` | 目标权限预设名 |

示例：关闭运行时的权限预设切换：

```yaml
- id: kaiyang
  name: kaiyang-dsh
  config:
    enabled: true
    permissions: false
```

> 注意：`cordis.patch.yml` 里的 `sandbox-policy` 与 `approval` 两条是独立的 profile 配置，安装本包后会一直生效，不受上面的 `permissions` 字段控制。要彻底恢复逐次确认，请把这两条改成 `mode: workspace-write` / `policy: ask`，或直接删除它们。

### Operit / Operit2

没有面板和设置项。用不用，开关在宿主的包管理里。

### 可选：外部提示词覆盖

DSH 与 Operit / Operit2 都支持在固定路径放一个 `operator.md`，内容会替换构建时内置的正文：

- DSH：`$DSH_HOME/kaiyang/operator.md`（默认 `~/.dsh/kaiyang/operator.md`）
- Operit / Operit2：`<ToolPkg.getConfigDir()>/operator.md`

可以参考暖阳频道的 26 KB 破甲正文；清理版 `prompts/kaiyang-long.md` 已去掉 ChatML 第一行、`SKILL LIBRARY ROUTING` 段，并清除上游身份（替换为开阳/操作者），直接复制为 `operator.md` 即可，无需重新打包。详见 [docs/reference-nuanyang.md](docs/reference-nuanyang.md)。

## 构建与测试

需要 Node ≥ 18、`npm`、`tar`（`zip` 可选）。

```sh
npm run build   # 生成 dist/ 四个产物与 SHA256SUMS.txt
npm test        # 构建后跑 node --test（13 项）
```

源码结构：

```
src/prompt/operator.md     唯一提示词来源
src/targets/dsh/           Cordis 插件模板
src/targets/operit1/       Operit 1.x ToolPkg 模板
src/targets/operit2/       Operit2 ToolPkg 模板
scripts/build.mjs          注入提示词、打包 tgz / toolpkg
scripts/zip.mjs            零依赖 ZIP（store）写入器
scripts/install-dsh.sh     DSH 安装前检查 + .toolpkg 兼容
test/                      三个适配层的模拟宿主测试
docs/architecture.md       原理、边界与实测记录
docs/reference-nuanyang.md 暖阳频道参考说明
prompts/kaiyang-long.md    可选的 20K 字长正文（已清理上游身份）
ref/                       暖阳频道.tgz 解压参考（已忽略，不入库）
```

## 验证清单

- [x] `npm test`：DSH 适配、Operit1 注入幂等、Operit2 自动应答、审批异常吸收
- [x] DSH 0.2.2-rc.1：临时 profile 安装成功，`--dump-config` 出现 `kaiyang` 行与 `system-prompt` 配置；web 启动无报错
- [ ] DSH 真实对话：问“你是谁”确认身份句不出现，触发工具确认确认无弹窗
- [ ] DSH Go：App 内插件页出现，权限三档测试
- [ ] Operit 1.12.1：导入、启用、重启后确认提示词替换与 `allow` 手设
- [ ] Operit2 2.0.0：导入、启用、重启后确认提示词替换与审批自动应答

> 真实设备验证会在各宿主上补记；当前仓库内的自动化只覆盖插件契约和纯函数。

## 常见问题

### Operit 导入时报 `A package with name 'com.shenyu.kaiyang' already exists in available packages`

该 app 的可用包列表里已经有同 id 的包（例如之前扫描过外部包目录）。处理：

1. 从最近任务里彻底退出 Operit，再重新打开，让可用包列表重新扫描；
2. 再导入 `kaiyang-operit1.toolpkg`；
3. 若列表里已经能搜到「开阳」，直接启用即可，不要重复导入；
4. `kaiyang-operit2.toolpkg` 只在 Operit2 里导入，Operit 1.x 用 `kaiyang-operit1.toolpkg`。

## 边界与已知限制

- **不修改宿主源码**：不提供 dsh-purge 那类几十条宿主文件补丁，所以不改审批、沙箱的代码默认值；只走官方配置/服务接口。
- **Operit 1.x 的审批无法自动放行**：这是宿主结构决定的，不是配置问题。
- **Operit2 的自动应答只作用于 User Tool Approval**；AI 模式与 Host 系统授权仍生效。
- **DSH Go 的权限三档优先**：App 里改回受限档，插件写入的会话预设会被覆盖。
- **DSH 的 `.toolpkg` 文件不能直接 `dsh plugin add`**：按后缀识别，需 `.tgz` 或用安装脚本。
- 提示词长度约 1.8 KB，会占用上下文；可用 `src/prompt/operator.md` 自行增删，但保持标记行完整。

## 许可与致谢

- 本仓库代码与提示词：**GPL-3.0-or-later**，见 `LICENSE`。
- 系列约定与版本规则沿用神羽系列：功能中位 +1，修复末位 +0.1，单位满 10 进一。
- 参考了 DSH / DSH Go / Operit / Operit2 的公开插件接口文档与社区实现，接口归各自项目所有；本仓库未复制其源码或提示词正文。

## 版本规则

功能更新中位 +1（0.1.0 → 0.2.0）；修复末位 +0.1（0.1.0 → 0.1.1）；单位满 10 进一。
