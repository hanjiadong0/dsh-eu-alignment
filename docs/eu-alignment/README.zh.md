# DeepSeek Harness 的欧盟对齐分支

[English](README.md) | 中文

这是 [deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness) 的非官方分支，沿用原项目的 MIT 许可证。它不是 DeepSeek 的产品，与 DeepSeek 没有关联。

## 目标

本分支保留 harness 的插件架构，删除所有通往 DeepSeek 服务或中国的数据路径，使 harness 可以在欧盟环境中运行：

| 范围 | 改动 |
|---|---|
| 遥测 | 反馈、会话和产品遥测默认关闭。OpenTelemetry 导出器保留为禁用的行，其导出内容不含按安装区分的用户标识。 |
| 上传 | 会话日志、插件列表和负载扩展的上传已从发布的 bundle 中删除。 |
| 身份 | 没有稳定的匿名用户标识，没有账号设备标识，请求中没有身份请求头。 |
| 登录 | DeepSeek 账号登录、其设置页面及其远程事件已删除。 |
| 模型 | 模型目录保留其条目，但通往中国托管 API（DeepSeek、Moonshot/Kimi、MiniMax、智谱/Z.ai、阿里巴巴通义千问 token 套餐、小米）的路由会被拒绝，已保存的路由也会被拒绝。这些厂商的开放权重模型在欧盟托管或本地端点上仍可使用，例如兼容 OpenAI 的 vLLM 或 Ollama 路由。 |
| DeepSeek 适配器 | DeepSeek 模型适配器作为私有测试包保留在工作区中。它们不发布，也没有公开包依赖它们。 |
| 搜索 | DeepSeek 网页搜索及其设置页面已删除。 |
| Office | 预构建的 LibreOffice kit 是可选的 peer 依赖。没有它时，Office 转换报告 `unavailable`，Office 技能仍会加载。 |
| 软件源 | npm 包来自用户包管理器配置所指定的源（默认为 registry.npmjs.org）；没有内置的备用镜像。模型下载不使用中国镜像。 |
| 包 | 这些包可以在另一个 npm scope 下构建，因此不会安装 harness 的任何 `@deepseek-ai/*` 包。 |

第二个目标是在欧洲使用时达到高安全标准。安全防护不得依赖于后续层可以关闭的设置。因此每项防护都有一个测试，在防护被移除时失败。

每项删减是一个带测试的提交，提交信息说明原因。删减规则以及执行这些规则的棘轮见 [CUT-RULES.zh.md](CUT-RULES.zh.md)。威胁模型审查及其未解决的发现见 [THREAT-MODEL.zh.md](THREAT-MODEL.zh.md)。出站测试让每个发布的 profile 连接本地模拟模型启动，任何非回环连接都会使测试失败。

## 基线

分支 `eu/0.2.1-rc.4` 从标签 `dsh-v0.2.1-rc.4` 开始。只有在审查差异之后才会采用更新的上游版本。

## 社区先前工作的经验

在本分支之前，已有若干公开项目从 harness 中删除遥测。它们的报告决定了本分支的方法：

- 仅有设置开关是不够的。后续的补丁层、加载失败的插件或改名的行都可能重新打开某个通道（[scarletkc/dsh-no-telemetry](https://github.com/scarletkc/dsh-no-telemetry)、[Euan-M-Campbell/dsh-off-the-record](https://github.com/Euan-M-Campbell/dsh-off-the-record)）。
- 一次性在所有地方删除源代码会引发许多连带修改，并使上游同步无法进行（[yantripe/deepseek-harness-local](https://github.com/yantripe/deepseek-harness-local)）。单独的默认值层使同步保持简单（[nentor/deepseek-harness-no-telemetry](https://github.com/nentor/deepseek-harness-no-telemetry)）。
- 测试必须在发生偏移时失败：受保护的行消失、允许列表之外的行被启用，以及任何出站连接（[masszhou/deepseek-harness-privacy](https://github.com/masszhou/deepseek-harness-privacy)、[nentor/deepseek-harness-no-telemetry](https://github.com/nentor/deepseek-harness-no-telemetry)）。
- fetch 防护无法拦截提前捕获 `fetch` 的代码或使用其他 HTTP 客户端的代码（[abm9111/dsh-hardening-kit](https://github.com/abm9111/dsh-hardening-kit)）。

## 状态

实验性。上游项目声明它是未经安全审计的开发者预览版。本分支不改变这一点。

## 如何检查（Linux）

```sh
pnpm install && pnpm run build --scope artifacts
pnpm exec vitest run packages/bundle packages/llm/llm-pi-ai packages/boot/plugin-manager packages/client/ui-plugin-manager packages/experimental/speech-to-text-sensevoice packages/feedback/command-feedback packages/document/office-to-pdf packages/skill/skill-office
# Egress trap: fails on any connect()/sendto() that is not loopback, DNS included (needs strace).
scripts/eu/egress-trap.sh 1500 node_modules/.bin/vitest run -c vitest.e2e.config.ts apps/cli/tests/profiles/headless/tests/keyless-smoke.e2e.ts apps/cli/tests/profiles/sdk/keyless-smoke.e2e.ts
scripts/eu/egress-trap.sh 120 bash scripts/eu/web-scenario.sh
# Load every public plugin package in a fresh context and write one JSON line for each.
DSH_HOME=$(mktemp -d) scripts/eu/egress-trap.sh 1500 node --import tsx/esm scripts/eu/plugin-load-check.ts plugin-load.jsonl
# Build and pack under the scope in scripts/eu/scope.env (the one place for the scope).
scripts/eu/build-renamed.sh "" /tmp/eu-build
```

## 插件加载检查

`scripts/eu/plugin-load-check.ts` 从源码导入 `packages/` 下的每个公开包，并以默认配置挂载它。它跳过 bundle。每个包得到一个状态：

| 状态 | 含义 |
|---|---|
| ACTIVE | 插件已启动。 |
| PENDING | 插件在等待另一个插件提供的服务。 |
| LIBRARY | 该包不导出插件。 |
| NEEDS-CONFIG | 插件需要显式配置。 |
| FAILED | 插件无法在普通 Node 上下文中启动。 |

本分支上的结果：319 个公开包：ACTIVE 105、PENDING 148、LIBRARY 56、NEEDS-CONFIG 5、FAILED 5。没有出站尝试。对于两棵树都包含的每个包，上游标签给出相同的状态。五个 FAILED 包在上游以相同方式失败：四个浏览器包导入 CSS，`dsh-jobs` 是抽象接缝。

## 在另一个 npm scope 下构建

`scripts/eu/build-renamed.sh [<@scope>] <work-dir> [commit]` 在另一个 npm scope 下构建一个提交。源码树保留上游 scope，因此上游同步保持简单。该脚本把提交复制到工作目录，替换每个文本文件中的 scope，用冻结的锁文件安装、构建，并为每个公开包打包，同时生成 `SHA256SUMS` 文件。

提交 `07e7cb8bac` 上的结果（scope `@eu-harness`，仅作测试名称）：

| 检查 | 结果 |
|---|---|
| 安装（冻结锁文件）和 `build --scope artifacts` | 7 个门禁全部通过 |
| 已打包的公开包 | 358 个中的 354 个 |
| 未打包 | 4 个原生插件（darwin-arm64、darwin-x64、linux-arm64、linux-x64）：每个都需要在其平台上构建；linux-x64 还需要 `musl-gcc` 来构建静态启动器 |
| 仍写有旧 scope 的清单 | 0，除了 3 个依赖 `libreoffice-kit` 0.1.5 的清单，该包以旧 scope 来自 npm 源 |
| 其他含旧组织名的文本 | `repository` 字段（上游源码 URL），以及模型体验文档中由 scope 派生的文件路径 |

scope 只在一处设置：`scripts/eu/scope.env`。

待定：最终的 scope 名称以及包的托管位置。GitHub Packages 要求 scope 与账号名相同。
