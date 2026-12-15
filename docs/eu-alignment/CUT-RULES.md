# Rules for a cut in this fork

English | [中文](CUT-RULES.zh.md)

A cut removes a data path, a provider or a package from the harness. These rules come from the work on this branch. Every cut follows them, and a reviewer checks them before a merge.

## 1. Red first

Every cut gets a test that fails before the cut and passes after it. Keep the proof in the commit message: the failing assertion, the test count before and after, and a mutant that brings the old behaviour back and fails again.

## 2. Never weaken a test

Remove a test only with proof that another test covers the same case, and name that test in the commit message. Adapt a test only when the change of behaviour is intended, and say so in the message. Do not loosen a schema or an assertion to make a test pass, for example `additionalProperties: false` to `true`.

## 3. Linux is the evidence

Run the checks on Linux. A failure that occurs only on Windows is not evidence for or against a cut. Before you call a failure real, run the test alone and run it on the unchanged base. A test that fails on the base or passes alone is recorded as such, with its output, and is not hidden.

Check that each tool runs with the intended runtime. A git hook that runs a Windows `node` on a Linux checkout fails for reasons that have nothing to do with the cut.

## 4. Ratchets

A ratchet is a check with a baseline that may only shrink. This fork has these ratchets:

| Ratchet | Where | Fails when |
|---|---|---|
| Host scan | `scripts/eu/ratchet/hosts.json`, test `packages/bundle/base/tests/eu-ratchet.spec.ts` | source outside tests names a DeepSeek or China host or a remote telemetry endpoint that is not in the baseline, or a baseline entry no longer matches |
| Import scan | `scripts/eu/ratchet/imports.json`, same test | a public package imports a removed or test-only package that is not in the baseline, or a baseline entry no longer matches |
| Egress trap | `scripts/eu/egress-trap.sh`, same test | the trap lets a remote connection pass, or blocks a loopback connection |
| Bundle rows | `packages/bundle/base/tests/eu-alignment.spec.ts` | a protected row disappears or is switched on, or a removed package comes back |
| Plugin load | `scripts/eu/plugin-load-check.ts` | a public plugin changes its load state compared with the upstream tag |

Each baseline entry has a reason. A new entry needs a reason in the commit message. Every pinned hash (inventory, lockfile, manifest, `SHA256SUMS`) changes only on purpose, with the reason in the commit message.

## 5. Same rule in every layer

When you remove a provider or an endpoint, check every layer in one pass: configuration defaults, user interface lists, build scripts, documentation, tests, runtime fallbacks and telemetry. A row that is off is not enough when the package default still names the host.

## 6. Threat-model simulation

When a group of cuts is done, run a read-only threat-model simulation of the fork in a separate work copy. The brief names four areas: data that leaves the machine, credentials, remote code or update channels, and sandbox escape. Reproduce every finding on Linux before you fix it, and fix it with the rules above.

## 7. Pushes

Before every push, run the name and secret scan. A hit blocks the push. Keep one commit for each cut, with the reason in the message.
