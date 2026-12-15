# 本分支的威胁模型审查

[English](THREAT-MODEL.md) | 中文

本页记录 [CUT-RULES.zh.md](CUT-RULES.zh.md) 第 6 条规定的只读威胁模型审查。另一个模型家族在单独的副本中对提交 `faec4fc55f` 做了静态审查，涵盖四个方面：离开本机的数据、凭据、远程代码或更新通道，以及工具约束。随后维护者在 Linux 上对照代码和上游标签逐项核实了每项发现。

## 审查后已修复

| 发现 | 修复 |
|---|---|
| 五个随附 bundle 的 README 仍描述已删除的厂商默认值（模型路由、账号配置项、会话上传）。 | 提交 `8b1b1e5b04`（G5d）重写了这些内容，并新增一个在出现此类文字时失败的测试。 |
| 欧盟 README 写着 npm 包只来自 registry.npmjs.org。插件管理器使用的是用户包管理器配置所指定的源。 | README 现已如实说明。仍然没有内置的备用镜像。 |

## 上游设计，本分支未改动

以下发现在上游标签上同样成立。本分支对 `packages/sandbox`、`packages/shell`、`packages/fs` 和 `packages/terminal` 没有任何改动。更改这些默认值是每个部署自己的产品决策。

| 发现 | 位置 | profile |
|---|---|---|
| 独立 SDK profile 以 `danger-full-access` 运行其持久 shell 和图片读取器。 | `packages/bundle/sdk-minimal/cordis.patch.yml`（`sandbox-policy`） | `sdk-minimal` |
| Linux shell 约束只限制文件操作；网络访问保持开放。 | `packages/shell/bash-sandbox/README.md`、`packages/sandbox/sandbox/README.md` | 基于 base 的 profile |
| 文件沙箱限制写入；工作区之外的读取、列目录和元数据保持开放。 | `packages/fs/fs-sandbox/README.md` | 基于 base 的 profile |
| web 抓取工具无需逐次审批即可运行。它拒绝非公开目的地址和跨源重定向。 | `packages/bundle/base/README.md`、`packages/web/web-fetch-http` | 基于 base 的 profile |

## 稍后检查的较低级别发现

| 发现 | 位置 |
|---|---|
| 模型发现接受按请求指定的 base URL；应有测试把每个已存凭据绑定到其来源。 | `packages/llm/llm-pi-ai/src/discovery.ts` |
| 插件首次安装时不检查独立签名；修复操作只在已有锁文件时使用冻结锁文件。 | `packages/boot/plugin-manager/src` |
| 默认读取仓库中的技能目录（`.dsh/skills`、`.agents/skills`）。 | `packages/skill/skill-filesystem/src/index.ts` |
| 路由策略检查主机名，而不是服务器所在位置。 | `packages/llm/llm-pi-ai/src/api-region-policy.ts` |

审查没有发现随附 profile 默认向厂商或中国主机发出的请求。出站陷阱对随附 profile 的运行没有观察到任何出站尝试。
