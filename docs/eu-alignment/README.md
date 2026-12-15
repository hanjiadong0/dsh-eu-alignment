# EU alignment fork of the DeepSeek Harness

English | [中文](README.zh.md)

This is an unofficial fork of [deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness), under the MIT license of the original. It is not a DeepSeek product. It has no connection to DeepSeek.

## Goal

The fork keeps the plugin architecture of the harness. It removes every data path to DeepSeek services or to China, so that the harness can run in an EU setting:

| Area | Change |
|---|---|
| Telemetry | Feedback, session and product telemetry are off by default. The OpenTelemetry exporters stay available as disabled rows, and their exports carry no per-install user id. |
| Uploads | The session-log, plugin-list and payload-extension uploads are removed from the shipped bundles. |
| Identity | No stable anonymous user id, no account device id and no identity headers on requests. |
| Sign-in | The DeepSeek account sign-in, its settings pages and its remote events are removed. |
| Models | The model catalog keeps its entries, but routes to hosted APIs in China (DeepSeek, Moonshot/Kimi, MiniMax, Zhipu/Z.ai, Alibaba Qwen token plans, Xiaomi) are refused, also when they are saved. Open-weight models from these vendors stay allowed on EU-hosted or local endpoints, for example an OpenAI-compatible vLLM or Ollama route. |
| DeepSeek adapters | The DeepSeek model adapters stay in the workspace as private test packages. They are not published, and no public package depends on them. |
| Search | DeepSeek web search and its settings page are removed. |
| Office | The prebuilt LibreOffice kit is an optional peer. Without it, Office conversion reports `unavailable` and the Office skills still load. |
| Registries | npm packages come from the registry that the user's package-manager configuration names (registry.npmjs.org by default); there is no built-in fallback mirror. Model downloads use no China mirror. |
| Packages | The packages can be built under another npm scope, so no `@deepseek-ai/*` package of the harness is installed. |

A second goal is a high safety standard for use in Europe. A safety guard must not depend on a setting that a later layer can switch off. Each guard therefore has a test that fails when the guard is removed.

Each cut is one commit with a test, and the commit message gives the reason. The rules for a cut, and the ratchets that enforce them, are in [CUT-RULES.md](CUT-RULES.md). The threat-model review and its open findings are in [THREAT-MODEL.md](THREAT-MODEL.md). An egress test boots each shipped profile against a local mock model and fails on any connection that is not loopback.

## Base

Branch `eu/0.2.1-rc.4` starts at tag `dsh-v0.2.1-rc.4`. A newer upstream version is taken only after a review of the differences.

## Lessons from earlier community work

Several public projects cut telemetry from the harness before this fork. Their reports shaped the method:

- A settings switch alone is not enough. A later patch layer, a plugin that fails to load, or a renamed row can switch a channel on again ([scarletkc/dsh-no-telemetry](https://github.com/scarletkc/dsh-no-telemetry), [Euan-M-Campbell/dsh-off-the-record](https://github.com/Euan-M-Campbell/dsh-off-the-record)).
- Removing source code everywhere at once caused many knock-on edits and stopped upstream syncs ([yantripe/deepseek-harness-local](https://github.com/yantripe/deepseek-harness-local)). A separate defaults layer kept syncs simple ([nentor/deepseek-harness-no-telemetry](https://github.com/nentor/deepseek-harness-no-telemetry)).
- Tests must fail on drift: a protected row that disappears, an enabled row outside an allowlist, and any outbound connection ([masszhou/deepseek-harness-privacy](https://github.com/masszhou/deepseek-harness-privacy), [nentor/deepseek-harness-no-telemetry](https://github.com/nentor/deepseek-harness-no-telemetry)).
- A fetch guard misses code that captured `fetch` early or uses another HTTP client ([abm9111/dsh-hardening-kit](https://github.com/abm9111/dsh-hardening-kit)).

## Status

Experimental. The upstream project states that it is a developer preview without a security audit. This fork does not change that.

## How to check (Linux)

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

## Plugin load check

`scripts/eu/plugin-load-check.ts` imports each public package under `packages/` from source and mounts it with its default configuration. It skips bundles. Each package gets one state:

| State | Meaning |
|---|---|
| ACTIVE | The plugin started. |
| PENDING | The plugin waits for a service that another plugin provides. |
| LIBRARY | The package exports no plugin. |
| NEEDS-CONFIG | The plugin requires an explicit configuration. |
| FAILED | The plugin cannot start in a plain Node context. |

Result on this branch: 319 public packages: ACTIVE 105, PENDING 148, LIBRARY 56, NEEDS-CONFIG 5, FAILED 5. No outbound attempt. The upstream tag gives the same state for each package that both trees contain. The five FAILED packages fail the same way upstream: four browser packages import CSS, and `dsh-jobs` is an abstract seam.

## Build under another npm scope

`scripts/eu/build-renamed.sh [<@scope>] <work-dir> [commit]` builds one commit under another npm scope. The source tree keeps the upstream scope, so upstream syncs stay simple. The script copies the commit to a work folder, replaces the scope in every text file, installs with the frozen lockfile, builds, and packs each public package with a `SHA256SUMS` file.

Result on the branch after G7 (scope `@eu-harness`, used as a test name only):

| Check | Result |
|---|---|
| Install (frozen lockfile) and `build --scope artifacts` | 7 of 7 gates pass |
| Public packages packed | 354 of 358 |
| Not packed | 4 native add-ons (darwin-arm64, darwin-x64, linux-arm64, linux-x64): each needs a build on its platform; linux-x64 also needs `musl-gcc` for the static launcher |
| Manifests that name the old scope | 0, except 3 that depend on `libreoffice-kit` 0.1.5, which comes from the npm registry under the old scope |
| Other text with the old organization name | the `repository` field (the upstream source URL) and file paths derived from the scope in model-experience documents |

The scope is set in one place: `scripts/eu/scope.env`.

Open: the final scope name and where the packages are hosted. GitHub Packages needs the scope to equal the account name.
