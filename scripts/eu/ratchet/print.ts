/** Print the current ratchet scan as JSON (used once to seed the baselines; afterwards they may only shrink). */
import { scanHosts, scanImports } from './scan.ts'

const extra = process.argv.slice(2)
process.stdout.write(`${JSON.stringify({ hosts: scanHosts(), imports: scanImports(extra) }, undefined, 2)}\n`)
