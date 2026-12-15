/**
 * EU alignment ratchets (rules in docs/eu-alignment/CUT-RULES.md):
 * - host ratchet: source outside tests names no DeepSeek or China host and no remote telemetry endpoint, except the
 *   entries in scripts/eu/ratchet/hosts.json, each with a reason;
 * - import ratchet: no public package imports a removed or test-only package, except the entries in
 *   scripts/eu/ratchet/imports.json;
 * - both baselines may only shrink: an entry that no longer matches fails until it is deleted;
 * - egress trap: scripts/eu/egress-trap.sh passes a loopback connection and fails a remote one.
 */

import { spawnSync } from 'node:child_process'
import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { repo, scanHosts, scanImports, type HostEntry, type ImportEntry } from '../../../../scripts/eu/ratchet/scan.ts'
import { REMOVED, TEST_ONLY } from '../../../../scripts/eu/ratchet/closed-packages.ts'

const ratchets = join(repo, 'scripts/eu/ratchet')

const baseline = <T>(name: string): T[] => JSON.parse(readFileSync(join(ratchets, name), 'utf8')) as T[]

describe('EU alignment ratchets', () => {
  it('names no DeepSeek or China host and no remote telemetry endpoint outside the host baseline', () => {
    const allowed = baseline<HostEntry>('hosts.json')
    for (const entry of allowed) expect(entry.reason.length, `${entry.file} ${entry.host} needs a reason`).toBeGreaterThan(10)
    const keys = new Set(allowed.map(entry => `${entry.file} ${entry.host}`))
    const found = scanHosts()
    expect(found.filter(key => !keys.has(key)), 'new host: remove it, or add it to scripts/eu/ratchet/hosts.json with a reason').toEqual([])
    expect([...keys].filter(key => !found.includes(key)), 'stale baseline entry: delete it (the baseline may only shrink)').toEqual([])
  })

  it('lets no public package import a removed or test-only package outside the import baseline', () => {
    const allowed = baseline<ImportEntry>('imports.json')
    const keys = new Set(allowed.map(entry => `${entry.file} ${entry.specifier}`))
    const found = scanImports([...Object.values(REMOVED), ...Object.values(TEST_ONLY)])
    expect(found.filter(key => !keys.has(key)), 'new import of a removed or test-only package').toEqual([])
    expect([...keys].filter(key => !found.includes(key)), 'stale baseline entry: delete it (the baseline may only shrink)').toEqual([])
  })

  it('keeps the shipped bundle READMEs free of vendor default routes, account rows and uploads', () => {
    // Rule 5 (same rule in every layer): the documentation of a shipped bundle follows its configuration.
    const stale = new RegExp([
      'deepseek-official', 'deepseek-account', 'deepseek-v4', 'deepseek-flash', 'DEEPSEEK_API_KEY', 'session-log-deepseek',
      'DeepSeek model connection', 'DeepSeek 模型连接', 'DeepSeek adapter', 'DeepSeek 适配器',
    ].join('|'))
    const hits: string[] = []
    for (const file of globSync('packages/bundle/*/README*.md', { cwd: repo })) {
      readFileSync(join(repo, file), 'utf8').split('\n').forEach((line, index) => {
        if (stale.test(line)) hits.push(`${file.split('\\').join('/')}:${index + 1}`)
      })
    }
    expect(hits.sort()).toEqual([])
  })

  const strace = spawnSync('sh', ['-c', 'command -v strace'], { encoding: 'utf8' }).status === 0
  it.skipIf(!strace)('egress trap passes a loopback connection and fails a remote one', { timeout: 60_000 }, () => {
    const trap = join(repo, 'scripts/eu/egress-trap.sh')
    const connect = (host: string) => `const s=require("node:net").connect({host:"${host}",port:9});s.on("error",()=>{});setTimeout(()=>process.exit(0),300)`
    const local = spawnSync('bash', [trap, '30', process.execPath, '-e', connect('127.0.0.1')], { encoding: 'utf8' })
    expect(local.status, local.stdout + local.stderr).toBe(0)
    // 192.0.2.1 is TEST-NET-1 (RFC 5737): the trap stops the attempt before any packet leaves.
    const remote = spawnSync('bash', [trap, '30', process.execPath, '-e', connect('192.0.2.1')], { encoding: 'utf8' })
    expect(remote.status, remote.stdout + remote.stderr).not.toBe(0)
    expect(remote.stdout + remote.stderr).toMatch(/192\.0\.2\.1/)
  })
})
