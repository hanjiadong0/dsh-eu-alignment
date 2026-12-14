/**
 * EU alignment: the shipped bundles configure no DeepSeek, upload or telemetry path.
 * The test fails when a protected row is missing (a renamed row would silently escape a `disabled` patch),
 * when it is switched back on, when a removed package comes back into a bundle row or manifest, or when a
 * bundle names a DeepSeek or China host or a DeepSeek default model.
 */

import { globSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { EU_UNPUBLISHED_PACKAGES } from '../../../../scripts/eu-unpublished-packages.ts'
import * as yaml from 'js-yaml'
import { entryListSchema } from '@deepseek-ai/cordis-plugin-include'

type Row = { id?: string; name?: string; disabled?: unknown; config?: Record<string, unknown>; insert?: Row[] }

const bundles = fileURLToPath(new URL('../../', import.meta.url))
const read = (rel: string) => readFileSync(resolve(bundles, rel), 'utf8')
const rowsOf = (rel: string): Row[] => {
  const parsed = yaml.load(read(rel), { schema: entryListSchema }) as Row[]
  return parsed.flatMap(patch => [patch, ...(patch.insert ?? [])]).filter(row => row.id !== undefined)
}

export const PROTECTED: Record<string, string[]> = {
  'base/cordis.patch.yml': [
    'otel', 'session-telemetry-otel',
  ],
  'web-app/cordis.patch.yml': [
    'desktop-product-telemetry', 'product-analytics',
  ],
}

/** Packages removed from this distribution's source (EU alignment): row id and package name. */
export const REMOVED: Record<string, string> = {
  'web-search-deepseek': '@deepseek-ai/dsh-web-search-deepseek',
  'web-deepseek-api': '@deepseek-ai/dsh-web-deepseek-api',
  'ui-settings-web-search': '@deepseek-ai/dsh-client-ui-settings-web-search',
  'deepseek-account': '@deepseek-ai/dsh-deepseek-account-platform',
  'account-controller': '@deepseek-ai/dsh-api-account-controller',
  'ui-settings-account': '@deepseek-ai/dsh-client-ui-settings-account',
  'ui-settings-session-log': '@deepseek-ai/dsh-client-ui-settings-session-log',
}

/** DeepSeek service packages kept in the source as test adapters only: private, in no shipped bundle. */
export const TEST_ONLY: Record<string, string> = {
  'llm-deepseek': '@deepseek-ai/dsh-llm-deepseek-api-key',
  'llm-deepseek-account': '@deepseek-ai/dsh-llm-deepseek-account',
  'deepseek-llm-api-extensions': '@deepseek-ai/dsh-deepseek-llm-api-extensions',
  'plugin-package-inventory-deepseek': '@deepseek-ai/dsh-plugin-package-inventory-deepseek',
  'session-log-deepseek': '@deepseek-ai/dsh-session-log-deepseek',
}

/** A public package that names DeepSeek only as a model label (the model weights stay allowed on EU routes). */
const PUBLIC_DEEPSEEK_NAMED = new Set(['@deepseek-ai/dsh-client-ui-deepseek-model-label-1017'])

const BUNDLE_FILES = [
  'base/cordis.patch.yml', 'web-app/cordis.patch.yml', 'web-app/presets/cordis.patch.yml', 'headless/cordis.patch.yml',
  'sdk-minimal/cordis.patch.yml', 'sdk-app/cordis.patch.yml', 'acp-app/cordis.patch.yml',
]
const FORBIDDEN_HOST = /deepseeksvc\.com|api\.deepseek\.com|platform\.deepseek\.com|npmmirror\.com|hf-mirror\.com|feishu\.cn/
// Chinese model weights stay allowed on EU-hosted or local routes; only the vendor API route is forbidden as a default.
const FORBIDDEN_DEFAULT = /deepseek-official/

describe('EU alignment of the shipped bundles', () => {
  for (const [file, ids] of Object.entries(PROTECTED)) {
    it(`${file}: every protected row exists and is disabled`, () => {
      const rows = rowsOf(file)
      for (const id of ids) {
        const row = rows.find(entry => entry.id === id)
        expect(row, `row ${id} exists`).toBeDefined()
        expect(row?.disabled, `row ${id} disabled`).toBe(true)
      }
    })
  }

  it('no bundle row or bundle manifest names a removed package', () => {
    for (const file of BUNDLE_FILES) {
      const rows = rowsOf(file)
      for (const [id, name] of Object.entries({ ...REMOVED, ...TEST_ONLY })) {
        expect(rows.find(row => row.id === id || row.name === name), `${file}: ${id}`).toBeUndefined()
      }
    }
    for (const dir of readdirSync(bundles, { withFileTypes: true }).filter(entry => entry.isDirectory())) {
      const manifest = read(`${dir.name}/package.json`)
      for (const name of Object.values({ ...REMOVED, ...TEST_ONLY })) expect(manifest, `${dir.name}/package.json: ${name}`).not.toContain(`"${name}"`)
    }
  })

  it('every DeepSeek service package is private, and no public package needs a private one at run time', () => {
    const root = resolve(bundles, '../..')
    type Manifest = { name?: string; private?: boolean } & Record<string, unknown>
    const manifests = new Map<string, Manifest>()
    for (const file of globSync(['packages/*/*/package.json', 'apps/*/package.json', 'native/*/packages/*/package.json'], { cwd: root })) {
      const manifest = JSON.parse(readFileSync(resolve(root, file), 'utf8')) as Manifest
      if (manifest.name !== undefined) manifests.set(manifest.name, manifest)
    }
    for (const name of Object.values(TEST_ONLY)) expect(manifests.get(name)?.private, `${name} is private`).toBe(true)
    for (const dir of Object.keys(EU_UNPUBLISHED_PACKAGES)) {
      expect((JSON.parse(readFileSync(resolve(root, dir, 'package.json'), 'utf8')) as Manifest).private, `${dir} is private`).toBe(true)
    }
    for (const [name, manifest] of manifests) {
      if (manifest.private === true) continue
      expect(/deepseek/.test(name.replace('@deepseek-ai/', '')) && !PUBLIC_DEEPSEEK_NAMED.has(name), `${name}: public DeepSeek service package`).toBe(false)
      for (const section of ['dependencies', 'optionalDependencies', 'peerDependencies']) {
        for (const dependency of Object.keys((manifest[section] ?? {}) as Record<string, string>)) {
          expect(manifests.get(dependency)?.private === true, `${name} ${section} -> private ${dependency}`).toBe(false)
        }
      }
    }
  })

  it('no bundle names a DeepSeek or China host, or the DeepSeek API route as a default (comments excluded)', () => {
    for (const file of BUNDLE_FILES) {
      const text = read(file).split('\n').filter(line => !/^\s*#/.test(line)).map(line => line.replace(/\s#\s.*$/, '')).join('\n')
      expect(text, file).not.toMatch(FORBIDDEN_HOST)
      expect(text, file).not.toMatch(FORBIDDEN_DEFAULT)
    }
  })

  it('web search has no built-in provider default; page reading stays on plain HTTP', () => {
    const web = rowsOf('base/cordis.patch.yml').find(row => row.id === 'web')
    expect(web?.config?.['searchProvider']).toBeUndefined()
    expect(web?.config?.['fetchProvider']).toBe('http')
  })

  it('the default model is a deployment choice, read from the environment', () => {
    const model = rowsOf('base/cordis.patch.yml').find(row => row.id === 'agent-default-model')
    expect(model?.config).toEqual({
      provider: { __jsExpr: "process.env.DSH_DEFAULT_MODEL_PROVIDER || 'unconfigured'" },
      model: { __jsExpr: "process.env.DSH_DEFAULT_MODEL || 'unconfigured'" },
    })
  })
})
