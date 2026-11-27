import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AiCompletionResult } from './ai-provider.gateway';

@Injectable()
export class AiUsagePricingService {
  constructor(private readonly config: ConfigService) {}

  estimateUsd(
    result: Pick<
      AiCompletionResult,
      | 'provider'
      | 'model'
      | 'inputTokens'
      | 'cachedInputTokens'
      | 'outputTokens'
    >,
  ): string | null {
    if (result.inputTokens <= 0 && result.outputTokens <= 0) return null;

    const provider = result.provider.toUpperCase();
    const model = result.model
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    const modelPrefix = 'AI_COST_' + provider + '_' + model;
    const providerPrefix = 'AI_COST_' + provider;
    const inputRate =
      this.readRate(modelPrefix + '_INPUT_USD_PER_MILLION') ??
      this.readRate(providerPrefix + '_INPUT_USD_PER_MILLION');
    const outputRate =
      this.readRate(modelPrefix + '_OUTPUT_USD_PER_MILLION') ??
      this.readRate(providerPrefix + '_OUTPUT_USD_PER_MILLION');
    const cachedInputRate = this.readRate(
      modelPrefix + '_CACHED_INPUT_USD_PER_MILLION',
    );

    if (inputRate === null || outputRate === null) return null;

    const cachedTokens = Math.min(
      Math.max(0, result.cachedInputTokens),
      Math.max(0, result.inputTokens),
    );
    const uncachedTokens = Math.max(0, result.inputTokens - cachedTokens);
    const cachedRate = cachedInputRate ?? inputRate;
    const amount =
      (uncachedTokens * inputRate +
        cachedTokens * cachedRate +
        result.outputTokens * outputRate) /
      1_000_000;

    return Number.isFinite(amount) ? amount.toFixed(8) : null;
  }

  private readRate(key: string): number | null {
    const raw = this.config.get<string>(key);
    if (raw === undefined || raw.trim() === '') return null;
    const value = Number(raw);
    return Number.isFinite(value) && value >= 0 ? value : null;
  }
}
