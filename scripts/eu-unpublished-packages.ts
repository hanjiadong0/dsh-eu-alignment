/**
 * EU alignment: packages that stay in the source as test adapters only. They are private, so no release packs or
 * publishes them, and no shipped bundle, application or public package may depend on them at run time.
 * The DeepSeek service adapters remain the reference model adapter of recorded tests; the replay harnesses read that
 * recorded wire format. Keyed by repository-relative package directory.
 */
export const EU_UNPUBLISHED_PACKAGES: Readonly<Record<string, string>> = {
  'packages/llm/llm-deepseek': 'DeepSeek wire-format adapter used by recorded agent-loop tests.',
  'packages/llm/llm-deepseek-api-key': 'DeepSeek API-key route used as the reference adapter in tests.',
  'packages/llm/llm-deepseek-account': 'DeepSeek account route kept for adapter tests.',
  'packages/llm/deepseek-llm-api-extensions': 'DeepSeek request extensions read by the recorded replays.',
  'packages/llm/plugin-package-inventory-deepseek': 'DeepSeek plugin inventory kept for CLI recording tests.',
  'packages/session/session-log-deepseek': 'DeepSeek session-log upload kept for its own tests.',
  'packages/credentials/deepseek-account': 'DeepSeek account service used by Desktop tests.',
  'packages/identity/anonymous-user-id': 'Install identifier kept for tests that assert it is not used.',
  'packages/test-support/llm-replay': 'Replay harness for the recorded DeepSeek wire format.',
  'packages/test-support/session-snapshot': 'Snapshot harness on top of the recorded replays.',
}
