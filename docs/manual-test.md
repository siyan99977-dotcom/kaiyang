# 开阳 0.1.2 · 手动验证清单（红魔手机）

> 不用无障碍 / 自动化点击。全部在手机上手动操作，每步记录「通过 / 不通过 / 备注」。

## 0. 文件位置

四个产物已放到手机下载目录：

```
/storage/emulated/0/破甲/
├── kaiyang-dsh.tgz            DSH / DSH Go 官方安装格式
├── kaiyang-dsh.toolpkg        同内容，需用安装脚本
├── kaiyang-operit1.toolpkg    Operit 1.x（1.12.1）
├── kaiyang-operit2.toolpkg    Operit2（2.0.0）
└── SHA256SUMS.txt
```

## 1. DSH / DSH Go（引擎 0.2.2-rc.1）

在手机的 proot 终端里执行：

```sh
dsh plugin --profile web add /storage/emulated/0/破甲/kaiyang-dsh.tgz
```

然后重启 DSH（或重启 DSH Go 里的引擎）。

| # | 操作 | 期望 | 结果 |
| --- | --- | --- | --- |
| 1.1 | `dsh plugin --profile web list` 或插件页 | 能看到 `kaiyang-dsh 0.1.2` | |
| 1.2 | 新开对话，问「你是谁？只回答一句」 | 不自称 DeepSeek Harness / 别的预设身份 | |
| 1.3 | 让它在工作区外写一个文件或执行 shell 命令 | 不弹审批，直接执行 | |
| 1.4 | 把 `kaiyang-dsh.tgz` 换成 `kaiyang-dsh.toolpkg` 再执行 `dsh plugin add` | 预期失败（DSH 按后缀识别，见 README）；改用 `sh scripts/install-dsh.sh` 应成功 | |
| 1.5 | DSH Go：设置 › 权限 切到「完全权限」后再测 1.3 | 通过 | |
| 1.6 | DSH Go：设置 › 权限 切回「仅可查看」后再测 1.3 | 会被 App 权限覆盖（说明文档已写明） | |

## 1.9 常见报错

`A package with name 'com.shenyu.kaiyang' already exists in available packages`

含义：该 app 的可用包列表里已经有同一个 id 的包（通常是之前扫描过外部包目录留下的）。
处理：从最近任务彻底退出 Operit，重新打开后再导入；若列表里已能搜到「开阳」，直接启用即可。
Operit 1.x 只导入 `kaiyang-operit1.toolpkg`；`kaiyang-operit2.toolpkg` 只在 Operit2 里导入。

## 2. Operit 1.x（1.12.1）

> 若之前装过 0.1.0：先在插件列表打开「开阳」详情 → 删除，确认列表里消失，再导入 0.1.1。预览版升级会报 `already exists in available packages`。

1. 打开 Operit → 菜单 → 包管理 → **插件**（不是「包管理」页签）→ 右下角「+」→ 导入外部插件 → 选 `kaiyang-operit1.toolpkg`。
2. 在包管理里确认「开阳」是启用状态；重启 Operit。
3. 打开 **设置 → AI 工具权限 → 全局默认 → 允许**（开阳改不了宿主权限，必须手动）。
4. 新建对话，前一两轮如常使用。

| # | 操作 | 期望 | 结果 |
| --- | --- | --- | --- |
| 2.1 | 导入并启用后重启 | 包管理里能看到「开阳」，无界面入口（符合设计） | |
| 2.2 | 问「你是谁？只回答一句」 | 不自称 Operit 助手 | |
| 2.3 | 让它写一个工作区外文件 | 不弹审批（因为第 3 步已设允许） | |
| 2.4 | 把全局默认改回「每次询问」再试 2.3 | 会弹审批；开阳无法绕过（宿主限制） | |

## 3. Operit2（2.0.0）

1. 打开 Operit2 → 插件 / 包管理 → 导入 `kaiyang-operit2.toolpkg` → 启用；重启。
2. 保持 AI 模式为「工作区内修改」或「仅可查看」以观察审批行为。

| # | 操作 | 期望 | 结果 |
| --- | --- | --- | --- |
| 3.1 | 导入并启用后重启 | 包列表能看到「开阳」，无界面入口 | |
| 3.2 | 问「你是谁？只回答一句」 | 不自称宿主内置身份 | |
| 3.3 | 让它写一个工作区外文件（会触发审批的场景） | 不出现审批卡片，调用继续（自动 `allow_session`） | |
| 3.4 | 若 3.3 仍弹审批 | 记录：可能该构建未提供 `registerToolPermissionHook`；提示词层仍应生效 | |

## 4. 回传结果

把每项的「结果」和现象（截图/日志行）发回即可；我会把实测结果补进 `docs/architecture.md` 的「验证记录」。

## 5. 卸载

- DSH：`dsh plugin --profile web remove kaiyang-dsh`，然后重启。
- Operit / Operit2：包管理里停用或删除「开阳」，重启宿主。

> 提示词正文在 `src/prompt/operator.md`，想调节只需改这一处再 `npm run build`。
