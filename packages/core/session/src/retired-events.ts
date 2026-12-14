/**
 * Session event types whose writer plugin was removed from this distribution.
 * Older sessions may contain them, so the types stay declared: a log that a
 * previous build wrote still loads and keeps its exact record. No current plugin
 * writes these events.
 */

/**
 * Exact secret-free DeepSeek Messages request recorded immediately before one
 * auxiliary search dispatch. Writer: the DeepSeek search provider, removed for
 * EU alignment.
 */
export interface DeepSeekSearchLlmRequest {
  /** Fully resolved Messages endpoint. */
  readonly endpoint: string
  /** `anthropic-version` header value. */
  readonly apiVersion: string
  /** Exact JSON body sent to the provider. */
  readonly body: {
    readonly model: string
    readonly max_tokens: number
    readonly messages: readonly [{
      readonly role: 'user'
      readonly content: readonly [{
        readonly type: 'text'
        readonly text: string
      }]
    }]
    readonly tools: readonly [{
      readonly type: 'web_search_20250305'
      readonly name: 'web_search'
      readonly max_uses: number
    }]
    /**
     * Thinking mode for the auxiliary turn. The provider always sent
     * `disabled`. Absent means the request omitted the field.
     */
    readonly thinking?: { readonly type: 'disabled' }
  }
}

declare module '@deepseek-ai/dsh-session/types' {
  interface SessionEventMap {
    /** Secret-free auxiliary DeepSeek search request recorded before dispatch (retired writer). */
    'web/deepseek-search-llm-request': DeepSeekSearchLlmRequest
  }
}
