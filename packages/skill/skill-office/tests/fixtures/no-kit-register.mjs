/** Register the resolve hook that hides the optional LibreOffice kit. */
import { register } from 'node:module'

register('./no-kit-hooks.mjs', import.meta.url)
