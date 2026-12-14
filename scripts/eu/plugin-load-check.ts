/**
 * EU alignment: load every public plugin package once.
 *
 * For each public workspace package under packages/ (bundles and client-only entries excluded), the check imports the
 * host entry from source and mounts it with its default Config in a fresh Cordis Context. It reports one state per
 * package: ACTIVE (loaded), PENDING (waits for an injected service that this bare Context does not provide), NEEDS-CONFIG
 * (the default Config is rejected), FAILED (import or apply threw) or LIBRARY (no plugin export). Run it under
 * scripts/eu/egress-trap.sh with a temporary DSH_HOME to also prove that loading opens no outbound connection.
 *
 * Usage: node --import tsx/esm scripts/eu/plugin-load-check.ts [out.jsonl]
 */
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { Context } from '@deepseek-ai/cordis'

const root = resolve(import.meta.dirname, '../..')
const out = process.argv[2] ?? 'plugin-load-check.jsonl'
const TIMEOUT_MS = 4000

interface Row { readonly name: string; readonly dir: string; readonly state: string; readonly detail?: string; readonly inject?: string[] }

process.on('unhandledRejection', () => {})
// A plugin may throw from a timer after its check; record it and keep checking the next package.
process.on('uncaughtException', (error) => { process.stderr.write(`uncaught (late plugin error): ${String(error).split('\n')[0]}\n`) })

function packages(): { name: string; dir: string; entry: string }[] {
  const rows: { name: string; dir: string; entry: string }[] = []
  for (const groupEntry of readdirSync(join(root, 'packages'), { withFileTypes: true })) {
    const group = groupEntry.name
    const groupDir = join(root, 'packages', group)
    if (!groupEntry.isDirectory() || group === 'bundle') continue
    for (const pkg of readdirSync(groupDir, { withFileTypes: true })) {
      if (!pkg.isDirectory()) continue
      const manifestPath = join(groupDir, pkg.name, 'package.json')
      if (!existsSync(manifestPath)) continue
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as { name?: string; private?: boolean }
      if (manifest.name === undefined || manifest.private === true) continue
      const entry = ['src/index.ts', 'src/index.tsx', 'src/index.mts'].map(file => join(groupDir, pkg.name, file)).find(existsSync)
      rows.push({ name: manifest.name, dir: `packages/${group}/${pkg.name}`, entry: entry ?? '' })
    }
  }
  return rows.sort((a, b) => a.dir.localeCompare(b.dir))
}

/**
 * First line of an error message.
 * @param error - any thrown value.
 * @returns the first message line.
 */
function firstLine(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error)
  return text.split('\n')[0] ?? ''
}

function pluginOf(mod: Record<string, unknown>): unknown {
  const candidate = mod.default
  if (typeof candidate === 'function') return candidate
  if (candidate !== null && typeof candidate === 'object' && typeof (candidate as { apply?: unknown }).apply === 'function') return candidate
  if (typeof mod.apply === 'function') return mod
  return undefined
}

function injectOf(plugin: unknown): string[] {
  const inject = (plugin as { inject?: unknown }).inject
  if (Array.isArray(inject)) return inject.map(String)
  if (inject !== null && typeof inject === 'object') return Object.keys(inject)
  return []
}

const sleep = (ms: number): Promise<'timeout'> => new Promise((done) => { setTimeout(() => { done('timeout') }, ms).unref() })

async function check(pkg: { name: string; dir: string; entry: string }): Promise<Row> {
  if (pkg.entry === '') return { name: pkg.name, dir: pkg.dir, state: 'NO-HOST-ENTRY' }
  let mod: Record<string, unknown>
  try { mod = await import(pkg.entry) as Record<string, unknown> } catch (error) {
    return { name: pkg.name, dir: pkg.dir, state: 'FAILED', detail: `import: ${firstLine(error)}` }
  }
  const plugin = pluginOf(mod)
  if (plugin === undefined) return { name: pkg.name, dir: pkg.dir, state: 'LIBRARY' }
  const inject = injectOf(plugin)
  const ctx = new Context()
  const errors: string[] = []
  ctx.on('internal/error' as never, ((error: unknown) => { errors.push(firstLine(error)) }) as never)
  try {
    const fiber: { state: number } & PromiseLike<unknown> = ctx.plugin(plugin as never, undefined as never)
    const settled = Promise.resolve(fiber).then(() => undefined, (error: unknown) => { errors.push(firstLine(error)) })
    await Promise.race([settled, sleep(TIMEOUT_MS)])
    const state = fiber.state
    const name = ['PENDING', 'LOADING', 'ACTIVE', 'FAILED', 'DISPOSED', 'UNLOADING'][state] ?? String(state)
    const detail = errors[0]
    const config = detail !== undefined && /schema|expected|required|config/i.test(detail)
    return { name: pkg.name, dir: pkg.dir, state: name === 'FAILED' && config ? 'NEEDS-CONFIG' : name, ...(detail === undefined ? {} : { detail }), inject }
  } catch (error) {
    const detail = firstLine(error)
    return { name: pkg.name, dir: pkg.dir, state: /schema|expected|required|config/i.test(detail) ? 'NEEDS-CONFIG' : 'FAILED', detail, inject }
  } finally {
    await Promise.race([Promise.resolve(ctx.fiber.dispose()).catch(() => {}), sleep(TIMEOUT_MS)])
  }
}

const rows: Row[] = []
for (const pkg of packages()) {
  const row = await check(pkg)
  rows.push(row)
  process.stderr.write(`${row.state.padEnd(13)} ${row.name}${row.detail === undefined ? '' : `  — ${row.detail.slice(0, 140)}`}\n`)
}
writeFileSync(out, rows.map(row => JSON.stringify(row)).join('\n') + '\n')
const counts: Record<string, number> = {}
for (const row of rows) counts[row.state] = (counts[row.state] ?? 0) + 1
process.stdout.write(`plugin-load-check: ${rows.length} public packages: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')}\n`)
process.exit(0)
