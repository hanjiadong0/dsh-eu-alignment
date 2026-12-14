/** EU alignment: the LibreOffice kit is an optional peer; a deployment without it still loads the provider. */
import { fileURLToPath } from 'node:url'
import { execa } from 'execa'
import { expect, it } from 'vitest'

const repo = fileURLToPath(new URL('../../../../', import.meta.url))

it('reports unavailable when the optional kit is not installed', { timeout: 60_000 }, async () => {
  const result = await execa(process.execPath, [
    '--import', 'tsx/esm',
    '--import', fileURLToPath(new URL('fixtures/no-kit-register.mjs', import.meta.url)),
    fileURLToPath(new URL('fixtures/no-kit-convert.ts', import.meta.url)),
  ], { cwd: repo, reject: false })
  expect(result.exitCode, result.stderr).toBe(0)
  expect(JSON.parse(result.stdout)).toEqual({
    code: 'unavailable', message: 'Office conversion needs the optional @deepseek-ai/libreoffice-kit package.',
  })
})
