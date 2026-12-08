/**
 * Single source of truth for the default model of each built-in AI provider.
 *
 * Both the runtime gateway (AiProviderGateway) and the integrations catalog
 * (IntegrationConfigService) must resolve the same model when the matching
 * *_MODEL environment variable is absent, otherwise the admin panel would show
 * one model while the gateway silently selected another (or none).
 */
export const AI_PROVIDER_DEFAULT_MODELS = {
  openai: 'gpt-6-luna',
  gemini: 'gemini-3.5-flash-lite',
  groq: 'openai/gpt-oss-20b',
  openrouter: 'openrouter/free',
} as const;

export type BuiltInAiProviderName = keyof typeof AI_PROVIDER_DEFAULT_MODELS;
