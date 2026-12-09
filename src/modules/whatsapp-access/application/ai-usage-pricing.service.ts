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
    const inputTokens = this.normalizeTokenCount(result.inputTokens);
    const outputTokens = this.normalizeTokenCount(result.outputTokens);
    const cachedInputTokens = Math.min(
      this.normalizeTokenCount(result.cachedInputTokens),
      inputTokens,
    );

    if (inputTokens === 0 && outputTokens === 0) return null;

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

    const uncachedTokens = inputTokens - cachedInputTokens;
    const cachedRate = cachedInputRate ?? inputRate;
    const amount =
      (uncachedTokens * inputRate +
        cachedInputTokens * cachedRate +
        outputTokens * outputRate) /
      1_000_000;

    return Number.isFinite(amount) && amount >= 0 ? amount.toFixed(8) : null;
  }

  private normalizeTokenCount(value: number): number {
    if (!Number.isFinite(value) || value <= 0) return 0;
    return Math.min(Number.MAX_SAFE_INTEGER, Math.floor(value));
  }

  private readRate(key: string): number | null {
    const raw = this.config.get<string>(key);
    if (raw === undefined || raw.trim() === '') return null;
    const value = Number(raw);
    return Number.isFinite(value) && value >= 0 ? value : null;
  }
}
