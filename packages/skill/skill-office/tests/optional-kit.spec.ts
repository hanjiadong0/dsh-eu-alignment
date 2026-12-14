/** EU alignment: the LibreOffice kit is an optional peer; the Office skills still load without it. */
import { fileURLToPath } from 'node:url'
import { execa } from 'execa'
import { expect, it } from 'vitest'

const repo = fileURLToPath(new URL('../../../../', import.meta.url))

it('loads the Office skills and states that the kit is not installed', { timeout: 60_000 }, async () => {
  const result = await execa(process.execPath, [
    '--import', 'tsx/esm',
    '--import', fileURLToPath(new URL('fixtures/no-kit-register.mjs', import.meta.url)),
    fileURLToPath(new URL('fixtures/no-kit-skill.ts', import.meta.url)),
  ], { cwd: repo, reject: false })
  expect(result.exitCode, result.stderr).toBe(0)
  const loaded = JSON.parse(result.stdout) as { render: string; docx: string }
  expect(loaded.render).toContain('LibreOffice Kit is not installed in this deployment.')
  expect(loaded.render).not.toContain('libreofficeKit')
  expect(loaded.docx).toContain('python-docx')
})
