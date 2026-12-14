/**
 * EU alignment: hosted model APIs of providers based in China are not served.
 *
 * The policy is about the API endpoint, not the model. Open-weight models from
 * these vendors stay usable through EU-hosted or local endpoints (an
 * OpenAI-compatible vLLM, Ollama or gateway route), because such a request never
 * reaches the vendor's own API.
 * @module @deepseek-ai/dsh-llm-pi-ai/api-region-policy
 */

/**
 * Catalog provider ids whose default endpoint is a hosted API of a provider based in China. They stay in the
 * catalog, because their model metadata also describes the open weights on a local or EU-hosted endpoint; a
 * route with one of these ids works only with a `baseURL` that is not blocked.
 */
export const BLOCKED_API_PROVIDERS: ReadonlySet<string> = new Set([
  'ant-ling',
  'deepseek',
  'kimi-coding',
  'minimax', 'minimax-cn',
  'moonshotai', 'moonshotai-cn',
  'qwen-token-plan', 'qwen-token-plan-cn', 'qwen-token-plan-individual',
  'xiaomi', 'xiaomi-token-plan-ams', 'xiaomi-token-plan-cn', 'xiaomi-token-plan-sgp',
  'zai', 'zai-coding-cn',
])

/** API host suffixes of providers based in China, matched on the host name and its subdomains. */
export const BLOCKED_API_HOST_SUFFIXES: readonly string[] = [
  'ant-ling.com',
  'deepseek.com', 'deepseeksvc.com',
  'kimi.com', 'moonshot.ai', 'moonshot.cn',
  'minimax.io', 'minimaxi.com',
  'aliyuncs.com', 'dashscope.aliyuncs.com',
  'xiaomimimo.com',
  'z.ai', 'bigmodel.cn',
]

/**
 * Whether a base URL points at a hosted API of a provider based in China.
 * Any host under the `.cn` top-level domain counts as well.
 * @param baseUrl - the route's base URL.
 * @returns true when the request would leave for a blocked API host.
 */
export function isBlockedApiUrl(baseUrl: string): boolean {
  let host: string
  try {
    host = new URL(baseUrl).hostname.toLowerCase().replace(/\.$/, '')
  } catch {
    return false
  }
  if (host.endsWith('.cn')) return true
  return BLOCKED_API_HOST_SUFFIXES.some(suffix => host === suffix || host.endsWith(`.${suffix}`))
}

/**
 * Throw when a route would send a request to a blocked API host.
 * @param provider - provider route key, for the message.
 * @param baseUrl - the resolved base URL, when known.
 */
export function assertAllowedApi(provider: string, baseUrl: string | undefined): void {
  if (baseUrl !== undefined && isBlockedApiUrl(baseUrl)) {
    throw new Error(`llm-pi-ai: provider "${provider}" points at ${new URL(baseUrl).hostname}, a hosted API of a provider`
      + ' based in China, which is not served (EU alignment)')
  }
}
