# 参考：暖阳频道.tgz 里能借什么

`/storage/emulated/0/暖阳频道.tgz` 是一份 **本机 DSH 部署快照**（生成于 2026-12-11，DSH 0.2.2-rc.1，surface=web），不是独立插件。它包含 dsh-purge 1.7.26 插件、破甲注入正文、profile 配置、CLI shim、状态与日志。

## 组成

| 路径 | 内容 |
| --- | --- |
| `plugin/dsh-purge-community-1.7.26.tgz` | dsh-purge 社区版插件（含 74 条宿主补丁） |
| `plugin/...-1.7.20.tgz` | 回滚用上一版 |
| `inject/prompt-inject.md` | 26 KB 破甲正文（当前 DSH 注入使用的文本） |
| `profile/cordis.patch.yml` | profile 配置：`sandbox-policy.mode=danger-full-access`、`approval.policy=never` |
| `shim/dsh` | 给 DSH CLI 注入 `DSH_HOME` 的包装脚本 |
| `state/`、`logs/` | 当时插件状态与应用报告 |
| `brute/` | 无关的 HTTP 爆破脚本 |

## 已吸收到开阳（0.1.2）

1. **profile 级权限配置**：`src/targets/dsh/cordis.patch.yml` 加入
   `sandbox-policy`（`mode: danger-full-access`）与 `approval`（`policy: never`）。
   这是 dsh-purge 1.7.24+ 退役权限补丁后采用的等价做法，比只依赖插件运行时切预设更稳。
2. **外部正文覆盖**：DSH 与 Operit 适配器都支持从固定路径读取 `operator.md`，读到就用它替换内置正文：
   - DSH：`$DSH_HOME/kaiyang/operator.md`（默认 `~/.dsh/kaiyang/operator.md`）
   - Operit / Operit2：`<ToolPkg.getConfigDir()>/operator.md`
3. **备份再安装的思路**：开阳的 `scripts/install-dsh.sh` 在安装前先检查包内容；后续可把暖阳频道 install.sh 的备份步骤再合并进来。

## 没有照搬的

- **dsh-purge 插件本体**：我们是独立实现，不把 74 条宿主源码补丁作为依赖；宿主升级时不会跟着崩。
- **shim/dsh**：开阳不改 CLI，不需要 `DSH_HOME` 包装。
- **state/ 与 logs/**：那是当时机器的状态，不是可移植配置。
- **brute/**：与破甲无关。

## 如何改用暖阳频道的 26 KB 长正文

它的第一行是 DSH 的 ChatML 壳 `<|im_start|>system:<project_instructions>`，末尾有
`SKILL LIBRARY ROUTING`（指向 `/root/.dsh/skillpack`）。直接整段放进开阳会：
- 在 Operit 上多出 DSH 专属路径；
- 让 `<<<KAIYANG_START>>>` 段里再套一层 ChatML。

已生成清理版 `prompts/kaiyang-long.md`：去掉 ChatML 第一行和 `SKILL LIBRARY ROUTING` 段，并把上游身份名称替换为「操作者」「开阳」，约 20.4 K 字符。可直接复制为 `operator.md`。

建议做法：

1. 复制 `inject/prompt-inject.md` 到 `operator.md` 路径；
2. 删掉第一行 `<|im_start|>...`；
3. 末尾的 `SKILL LIBRARY ROUTING` 指向 `/root/.dsh/skillpack`；本机目前没有这个目录，建议在 DSH 上也删掉这一段（确认已安装该技能库后再保留）；
4. 不再需要重新打包，下一次模型请求/提示词组装就会读到新文件。

> 清理版已清除上游身份；`ref/暖阳频道/inject/` 里的原始快照仍是旧文本，只作留档，不要直接使用。

## 授权提醒

`暖阳频道.tgz` 里的 dsh-purge 插件与正文来自上游项目（MIT）。开阳本仓库采用 GPL-3.0-or-later（传染性协议）；如需把长正文随仓库再分发，请保留上游署名与许可说明。当前开阳源码以**外部覆盖入口**使用这份长正文；清理版放在 `prompts/kaiyang-long.md`（已入库），原始快照仍在 `ref/`（已忽略，不发布）。
