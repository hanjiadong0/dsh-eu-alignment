/** EU alignment: packages that no shipped bundle or public package may use (shared by the EU alignment tests). */

/** Packages removed from this distribution's source (EU alignment): row id and package name. */
export const REMOVED: Record<string, string> = {
  'web-search-deepseek': '@deepseek-ai/dsh-web-search-deepseek',
  'web-deepseek-api': '@deepseek-ai/dsh-web-deepseek-api',
  'ui-settings-web-search': '@deepseek-ai/dsh-client-ui-settings-web-search',
  'deepseek-account': '@deepseek-ai/dsh-deepseek-account-platform',
  'account-controller': '@deepseek-ai/dsh-api-account-controller',
  'ui-settings-account': '@deepseek-ai/dsh-client-ui-settings-account',
  'ui-settings-session-log': '@deepseek-ai/dsh-client-ui-settings-session-log',
}

/** DeepSeek service packages kept in the source as test adapters only: private, in no shipped bundle. */
export const TEST_ONLY: Record<string, string> = {
  'llm-deepseek': '@deepseek-ai/dsh-llm-deepseek-api-key',
  'llm-deepseek-account': '@deepseek-ai/dsh-llm-deepseek-account',
  'deepseek-llm-api-extensions': '@deepseek-ai/dsh-deepseek-llm-api-extensions',
  'plugin-package-inventory-deepseek': '@deepseek-ai/dsh-plugin-package-inventory-deepseek',
  'session-log-deepseek': '@deepseek-ai/dsh-session-log-deepseek',
}
