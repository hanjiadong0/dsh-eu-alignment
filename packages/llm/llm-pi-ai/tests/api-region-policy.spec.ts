import { describe, expect, it } from 'vitest'
import { builtinProviders } from '@earendil-works/pi-ai/providers/all'
import { BLOCKED_API_PROVIDERS, assertAllowedApi, isBlockedApiUrl } from '../src/api-region-policy.ts'
import { catalogProviderIds, resolveRouteModels } from '../src/catalog.ts'

describe('EU alignment: hosted APIs of providers based in China', () => {
  it('a catalog route keeps its model metadata, but its default China API endpoint is refused', () => {
    expect(catalogProviderIds()).toContain('deepseek')
    expect(() => { resolveRouteModels({ provider: 'deepseek', defaultContextWindow: 64000, defaultMaxTokens: 8000, defaultInput: ['text'] } as never) })
      .toThrow(/based in China/)
  })

  it('the same catalog route on a local endpoint is served (open weights hosted locally)', () => {
    const route = resolveRouteModels({ provider: 'deepseek', baseURL: 'http://127.0.0.1:8000', defaultContextWindow: 64000, defaultMaxTokens: 8000, defaultInput: ['text'] } as never)
    expect(JSON.stringify(route)).toContain('127.0.0.1:8000')
  })

  it('every installed catalog provider with a China API host is in the blocked list', () => {
    for (const provider of builtinProviders()) {
      if (provider.baseUrl && isBlockedApiUrl(provider.baseUrl)) expect(BLOCKED_API_PROVIDERS.has(provider.id), provider.id).toBe(true)
    }
  })

  it('matches API hosts and subdomains, and any .cn host, but not look-alike hosts', () => {
    for (const url of [
      'https://api.deepseek.com', 'https://api.moonshot.cn/v1', 'https://open.bigmodel.cn/api', 'https://api.z.ai/api',
      'https://token-plan.cn-beijing.maas.aliyuncs.com/v1', 'https://api.minimaxi.com/anthropic', 'https://example.com.cn/v1',
    ]) expect(isBlockedApiUrl(url), url).toBe(true)
    for (const url of ['http://127.0.0.1:8000/v1', 'https://vllm.eu.example/v1', 'https://notdeepseek.com/v1', 'https://api.openai.com/v1']) {
      expect(isBlockedApiUrl(url), url).toBe(false)
    }
  })

  it('a configured route to a China API is refused, also under another route name', () => {
    expect(() => { resolveRouteModels({ provider: 'my-route', baseURL: 'https://api.deepseek.com', api: 'openai-completions', models: [{ id: 'deepseek-chat' }], defaultContextWindow: 64000, defaultMaxTokens: 8000, defaultInput: ['text'] } as never) })
      .toThrow(/based in China/)
    expect(() => { assertAllowedApi('deepseek', 'https://api.deepseek.com') }).toThrow(/not served/)
  })

  it('a Chinese open-weight model on a local or EU-hosted endpoint stays allowed', () => {
    const route = resolveRouteModels({ provider: 'local-vllm', baseURL: 'http://127.0.0.1:8000/v1', api: 'openai-completions', models: [{ id: 'deepseek-v4-flash' }, { id: 'qwen3-coder' }], defaultContextWindow: 64000, defaultMaxTokens: 8000, defaultInput: ['text'] } as never)
    expect(JSON.stringify(route)).toContain('deepseek-v4-flash')
    expect(() => { assertAllowedApi('local-vllm', 'http://127.0.0.1:8000/v1') }).not.toThrow()
  })
})
