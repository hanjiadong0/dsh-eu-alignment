/**
 * EU alignment: the shipped bundles configure no DeepSeek, upload or telemetry path.
 * The test fails when a protected row is missing (a renamed row would silently escape a `disabled` patch),
 * when it is switched back on, when a removed package comes back into a bundle row or manifest, or when a
 * bundle names a DeepSeek or China host or a DeepSeek default model.
 */

import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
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
    'deepseek-llm-api-extensions', 'session-log-deepseek', 'plugin-package-inventory-deepseek', 'deepseek-account',
    'otel', 'session-telemetry-otel', 'llm-deepseek', 'llm-deepseek-account',
  ],
  'web-app/cordis.patch.yml': [
    'desktop-product-telemetry', 'product-analytics', 'ui-settings-account', 'account-controller',
    'ui-settings-session-log',
  ],
  'sdk-minimal/cordis.patch.yml': ['deepseek-llm-api-extensions', 'session-log-deepseek', 'plugin-package-inventory-deepseek', 'llm-deepseek'],
  'headless/cordis.patch.yml': ['deepseek-account'],
}

/** Packages removed from this distribution's source (EU alignment): row id and package name. */
export const REMOVED: Record<string, string> = {
  'web-search-deepseek': '@deepseek-ai/dsh-web-search-deepseek',
  'web-deepseek-api': '@deepseek-ai/dsh-web-deepseek-api',
  'ui-settings-web-search': '@deepseek-ai/dsh-client-ui-settings-web-search',
}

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
      for (const [id, name] of Object.entries(REMOVED)) {
        expect(rows.find(row => row.id === id || row.name === name), `${file}: ${id}`).toBeUndefined()
      }
    }
    for (const dir of readdirSync(bundles, { withFileTypes: true }).filter(entry => entry.isDirectory())) {
      const manifest = read(`${dir.name}/package.json`)
      for (const name of Object.values(REMOVED)) expect(manifest, `${dir.name}/package.json: ${name}`).not.toContain(`"${name}"`)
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
