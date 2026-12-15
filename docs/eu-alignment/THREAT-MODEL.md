# Threat-model review of the fork

English | [中文](THREAT-MODEL.zh.md)

This page records the read-only threat-model review of rule 6 in [CUT-RULES.md](CUT-RULES.md). A second model family reviewed the branch statically, at the commit that added CUT-RULES.md, in a separate copy, with four areas: data that leaves the machine, credentials, remote code or update channels, and tool confinement. A maintainer then checked each finding against the code and the upstream tag on Linux.

## Fixed after the review

| Finding | Fix |
|---|---|
| Five shipped bundle READMEs still described the removed vendor defaults (model route, account row, session upload). | Change G5d rewrites them and adds a test that fails on that text. |
| The EU README said that npm packages come from registry.npmjs.org only. The plugin manager uses the registry that the user's package-manager configuration names. | The README now states this. There is still no built-in fallback mirror. |

## Upstream design, not changed by this fork

These findings are true on the upstream tag as well. The fork has no change in `packages/sandbox`, `packages/shell`, `packages/fs` or `packages/terminal`. A change of these defaults is a product decision for each deployment.

| Finding | Where | Profiles |
|---|---|---|
| The standalone SDK profile runs its persistent shell and image reader with `danger-full-access`. | `packages/bundle/sdk-minimal/cordis.patch.yml` (`sandbox-policy`) | `sdk-minimal` |
| The Linux shell confinement restricts file effects only; network access stays open. | `packages/shell/bash-sandbox/README.md`, `packages/sandbox/sandbox/README.md` | base profiles |
| The file sandbox restricts writes; reads, listings and metadata outside the workspace stay open. | `packages/fs/fs-sandbox/README.md` | base profiles |
| The web fetch tool runs without per-call approval. It rejects non-public destinations and cross-origin redirects. | `packages/bundle/base/README.md`, `packages/web/web-fetch-http` | base profiles |

## Lower findings to check later

| Finding | Where |
|---|---|
| Model discovery accepts a request-specific base URL; a test should bind each stored credential to its origin. | `packages/llm/llm-pi-ai/src/discovery.ts` |
| Plugin installation checks no independent signature on a first install; repair uses a frozen lockfile only when one exists. | `packages/boot/plugin-manager/src` |
| Repository skill folders (`.dsh/skills`, `.agents/skills`) are read by default. | `packages/skill/skill-filesystem/src/index.ts` |
| The route policy checks host names, not the location of the server. | `packages/llm/llm-pi-ai/src/api-region-policy.ts` |

The review did not find a default request from a shipped profile to a vendor or China host. The egress trap runs of the shipped profiles saw no outbound attempt.
