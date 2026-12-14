/** Child process: load the Office skills while the optional kit cannot be resolved. */
import { Context } from '@deepseek-ai/cordis'
import SkillRegistry from '@deepseek-ai/dsh-skill'
import * as SkillOffice from '../../src/index.ts'

const ctx = new Context()
await ctx.plugin(SkillRegistry)
await ctx.plugin(SkillOffice, { node: process.execPath })
const render = await ctx.skills.get('office-render')
const docx = await ctx.skills.get('office-docx')
await ctx.fiber.dispose()
process.stdout.write(JSON.stringify({ render: render?.content ?? '', docx: docx?.content ?? '' }))
