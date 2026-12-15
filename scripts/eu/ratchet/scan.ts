/**
 * EU alignment ratchet scanners, shared by packages/bundle/base/tests/eu-ratchet.spec.ts and the seed command.
 * Rules: docs/eu-alignment/CUT-RULES.md.
 */

import { existsSync, globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { EU_UNPUBLISHED_PACKAGES } from '../../eu-unpublished-packages.ts'

export const repo = fileURLToPath(new URL('../../../', import.meta.url))

/** DeepSeek and China API, mirror and cloud hosts. */
const HOST_PATTERNS = [
  String.raw`deepseek(?:svc)?\.(?:com|ai)`,
  String.raw`moonshot\.(?:cn|ai)`,
  String.raw`minimaxi?\.(?:com|io|chat)`,
  String.raw`bigmodel\.cn`,
  String.raw`(?<![a-z0-9-])z\.ai`,
  String.raw`aliyuncs\.com`,
  String.raw`dashscope[a-z0-9.-]*`,
  String.raw`xiaomimimo\.com`,
  String.raw`npmmirror\.com`,
  String.raw`hf-mirror\.com`,
  String.raw`modelscope\.cn`,
  String.raw`myqcloud\.com`,
  String.raw`volces\.com`,
  String.raw`baidubce\.com`,
  String.raw`(?<![a-z0-9-])qq\.com`,
]
const HOST = new RegExp(`[a-z0-9.-]*(?:${HOST_PATTERNS.join('|')})`, 'g')
/** An OpenTelemetry export path on a host that is not loopback. */
const TELEMETRY = /https?:\/\/(?!127\.0\.0\.1|localhost|\[::1\])[^\s'"`]*\/v1\/(?:logs|traces|metrics)/g
const SOURCE = '{packages/*/*,apps/*,native/*/packages/*}/**/*.{ts,tsx,mts,cts,js,mjs,cjs,json,yml,yaml,example}'
const SKIP = /(?:^|\/)(?:node_modules|dist|lib|tests?|__tests__|fixtures)\/|\.(?:spec|test|e2e)\.[a-z]+$|(?:^|\/)package\.json$|CHANGELOG/

export type HostEntry = { file: string; host: string; reason: string }
export type ImportEntry = { file: string; specifier: string; reason: string }

const sources = (): string[] => globSync(SOURCE, { cwd: repo, exclude: name => name === 'node_modules' || name === 'dist' || name === 'lib' })
  .map(file => file.split('\\').join('/'))
  .filter(file => !SKIP.test(file))
  .sort()

/** Every (file, host) pair that the host ratchet sees. */
export function scanHosts(): string[] {
  const found = new Set<string>()
  for (const file of sources()) {
    const text = readFileSync(join(repo, file), 'utf8')
    for (const match of text.matchAll(HOST)) found.add(`${file} ${match[0]}`)
    for (const match of text.matchAll(TELEMETRY)) found.add(`${file} ${match[0]}`)
  }
  return [...found].sort()
}

/** Names of packages that no public package may import. */
function closedNames(extra: Iterable<string>): Set<string> {
  const names = new Set(extra)
  for (const dir of Object.keys(EU_UNPUBLISHED_PACKAGES)) {
    const manifest = join(repo, dir, 'package.json')
    if (existsSync(manifest)) names.add((JSON.parse(readFileSync(manifest, 'utf8')) as { name: string }).name)
  }
  return names
}

/** Every (file, specifier) pair where a public package's source imports a closed package. */
export function scanImports(extra: Iterable<string>): string[] {
  const closed = closedNames(extra)
  const found = new Set<string>()
  const specifier = /(?:from\s+|import\s*\(\s*|require\s*\(\s*|import\s+)['"]([^'"]+)['"]/g
  for (const file of sources()) {
    if (!/\.(?:ts|tsx|mts|cts|js|mjs|cjs)$/.test(file)) continue
    const dir = file.split('/').slice(0, file.startsWith('native/') ? 4 : file.startsWith('apps/') ? 2 : 3).join('/')
    const manifest = join(repo, dir, 'package.json')
    if (!existsSync(manifest) || (JSON.parse(readFileSync(manifest, 'utf8')) as { private?: boolean }).private === true) continue
    for (const match of readFileSync(join(repo, file), 'utf8').matchAll(specifier)) {
      const name = (match[1] ?? '').split('/').slice(0, 2).join('/')
      if (closed.has(name)) found.add(`${file} ${name}`)
    }
  }
  return [...found].sort()
}
