# EU alignment fork of the DeepSeek Harness

This is an unofficial fork of [deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness), under the MIT
license of the original. It is not a DeepSeek product. It has no connection to DeepSeek.

## Goal

The fork keeps the plugin architecture of the harness. It removes every data path to DeepSeek services or to China, so that
the harness can run in an EU setting:

| Area | Change |
|---|---|
| Telemetry | Feedback, session and product telemetry exporters are off, then removed. |
| Uploads | The session-log, plugin-list and payload-extension uploads are off, then removed. |
| Identity | No stable anonymous user id and no identity headers on requests. |
| Sign-in | The DeepSeek account sign-in is removed. |
| Models | Hosted APIs of providers in China (DeepSeek, Moonshot/Kimi, MiniMax, Zhipu/Z.ai, Alibaba Qwen token plans, Xiaomi) are removed from the model catalog, and saved routes to their hosts are rejected. Open-weight models from these vendors stay allowed on EU-hosted or local endpoints (for example an OpenAI-compatible vLLM or Ollama route). |
| Search | DeepSeek web search is removed. |
| Registries | npm packages come from registry.npmjs.org only; model downloads use no China mirror. |
| Packages | The packages move to their own scope, so no `@deepseek-ai/*` package is installed. |

Each cut is one commit with a test. An egress test boots each shipped profile against a local mock model and fails on any
connection that is not loopback.

## Base

Branch `eu/0.2.1-rc.4` starts at tag `dsh-v0.2.1-rc.4`. A newer upstream version is taken only after a review of the
differences.

## Lessons from earlier community work

Several public projects cut telemetry from the harness before this fork. Their reports shaped the method:

- A settings switch alone is not enough. A later patch layer, a plugin that fails to load, or a renamed row can switch a
  channel on again ([scarletkc/dsh-no-telemetry](https://github.com/scarletkc/dsh-no-telemetry),
  [Euan-M-Campbell/dsh-off-the-record](https://github.com/Euan-M-Campbell/dsh-off-the-record)).
- Removing source code everywhere at once caused many knock-on edits and stopped upstream syncs
  ([yantripe/deepseek-harness-local](https://github.com/yantripe/deepseek-harness-local)). A separate defaults layer kept
  syncs simple ([nentor/deepseek-harness-no-telemetry](https://github.com/nentor/deepseek-harness-no-telemetry)).
- Tests must fail on drift: a protected row that disappears, an enabled row outside an allowlist, and any outbound connection
  ([masszhou/deepseek-harness-privacy](https://github.com/masszhou/deepseek-harness-privacy),
  [nentor/deepseek-harness-no-telemetry](https://github.com/nentor/deepseek-harness-no-telemetry)).
- A fetch guard misses code that captured `fetch` early or uses another HTTP client
  ([abm9111/dsh-hardening-kit](https://github.com/abm9111/dsh-hardening-kit)).

## Status

Experimental. The upstream project states that it is a developer preview without a security audit. This fork does not change
that.

## How to check (Linux)

```sh
pnpm install && pnpm run build --scope artifacts
pnpm exec vitest run packages/bundle packages/llm/llm-pi-ai packages/boot/plugin-manager packages/client/ui-plugin-manager packages/experimental/speech-to-text-sensevoice packages/feedback/command-feedback
# Egress trap: fails on any connect()/sendto() that is not loopback, DNS included (needs strace).
scripts/eu/egress-trap.sh 1500 node_modules/.bin/vitest run -c vitest.e2e.config.ts apps/cli/tests/profiles/headless/tests/keyless-smoke.e2e.ts
scripts/eu/egress-trap.sh 120 bash scripts/eu/web-scenario.sh
# Build and pack under the scope in scripts/eu/scope.env (the one place for the scope).
scripts/eu/build-renamed.sh "" /tmp/eu-build
```

## Build under another npm scope (G7)

`scripts/eu/build-renamed.sh [<@scope>] <work-dir> [commit]` builds one commit under another npm scope. The
source tree keeps the upstream scope, so upstream syncs stay simple. The script copies the commit to a work
folder, replaces the scope in every text file, installs with the frozen lockfile, builds, and packs each public
package with a `SHA256SUMS` file.

Result on this branch (scope `@eu-harness`, used as a test name only):

| Check | Result |
|---|---|
| Install (frozen lockfile) and `build --scope artifacts` | 7 of 7 gates pass |
| Public packages packed | 354 of 358 |
| Not packed | 4 native add-ons (darwin-arm64, darwin-x64, linux-arm64, linux-x64): each needs a build on its platform; linux-x64 also needs `musl-gcc` for the static launcher |
| Manifests that name the old scope | 0, except 3 that depend on `libreoffice-kit` 0.1.5, which comes from the npm registry under the old scope |
| Other text with the old organization name | the `repository` field (the upstream source URL) and file paths derived from the scope in model-experience documents |

The scope is set in one place: `scripts/eu/scope.env`.

Open: the final scope name and where the packages are hosted. GitHub Packages needs the scope to equal the
account name.
