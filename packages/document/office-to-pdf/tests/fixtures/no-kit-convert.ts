/** Child process: convert one document while the optional kit cannot be resolved. */
import { Context } from '@deepseek-ai/cordis'
import OfficeToPdf, { OfficeSourceKey, type OfficeToPdfRequest } from '../../src/index.ts'

const bytes = new Uint8Array([80, 75, 3, 4])
const request: OfficeToPdfRequest = { extension: 'docx', priority: 'foreground', source: {
  key: OfficeSourceKey('no-kit'), version: 'v1', bytes: bytes.length, read: async () => ({ bytes, version: 'v1' }),
} }
const ctx = new Context()
await ctx.plugin(OfficeToPdf, {})
let outcome: { code?: unknown; message: string }
try {
  await ctx.officeToPdf.convert(request)
  outcome = { message: 'converted' }
} catch (error) {
  outcome = error instanceof Error ? { code: 'code' in error ? error.code : undefined, message: error.message } : { message: String(error) }
}
await ctx.fiber.dispose()
process.stdout.write(JSON.stringify(outcome))
