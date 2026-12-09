import { ConfigService } from '@nestjs/config';
import { AiUsagePricingService } from './ai-usage-pricing.service';

describe('AiUsagePricingService', () => {
  it('estimates cost using explicit per-million token rates', () => {
    const config = {
      get: jest.fn((key: string) =>
        key === 'AI_COST_OPENAI_INPUT_USD_PER_MILLION'
          ? '0.15'
          : key === 'AI_COST_OPENAI_OUTPUT_USD_PER_MILLION'
            ? '0.60'
            : undefined,
      ),
    };
    const service = new AiUsagePricingService(
      config as unknown as ConfigService,
    );

    expect(
      service.estimateUsd({
        provider: 'openai',
        model: 'gpt-4.1-mini',
        inputTokens: 1000,
        cachedInputTokens: 0,
        outputTokens: 500,
      }),
    ).toBe('0.00045000');
  });

  it('uses cached input token pricing when the provider reports cache usage', () => {
    const config = {
      get: jest.fn((key: string) => {
        if (key === 'AI_COST_OPENAI_GPT_6_LUNA_INPUT_USD_PER_MILLION')
          return '0.10';
        if (key === 'AI_COST_OPENAI_GPT_6_LUNA_CACHED_INPUT_USD_PER_MILLION')
          return '0.01';
        if (key === 'AI_COST_OPENAI_GPT_6_LUNA_OUTPUT_USD_PER_MILLION')
          return '0.50';
        return undefined;
      }),
    };
    const service = new AiUsagePricingService(
      config as unknown as ConfigService,
    );
    expect(
      service.estimateUsd({
        provider: 'openai',
        model: 'gpt-6-luna',
        inputTokens: 1000,
        cachedInputTokens: 200,
        outputTokens: 500,
      }),
    ).toBe('0.00033200');
  });
  it('returns null rather than inventing cost when rates are not configured', () => {
    const service = new AiUsagePricingService({
      get: jest.fn().mockReturnValue(undefined),
    } as unknown as ConfigService);

    expect(
      service.estimateUsd({
        provider: 'groq',
        model: 'free-model',
        inputTokens: 100,
        cachedInputTokens: 0,
        outputTokens: 50,
      }),
    ).toBeNull();
  });

  it('does not report zero cost when the provider omits usage', () => {
    const service = new AiUsagePricingService({
      get: jest.fn().mockReturnValue(0),
    } as unknown as ConfigService);
    expect(
      service.estimateUsd({
        provider: 'openai',
        model: 'gpt-6-luna',
        inputTokens: 0,
        cachedInputTokens: 0,
        outputTokens: 0,
      }),
    ).toBeNull();
  });
  it('rejects invalid or negative rate configuration', () => {
    const config = {
      get: jest.fn((key: string) =>
        key.endsWith('_INPUT_USD_PER_MILLION') ? '-1' : '0.5',
      ),
    };
    const service = new AiUsagePricingService(
      config as unknown as ConfigService,
    );

    expect(
      service.estimateUsd({
        provider: 'openai',
        model: 'gpt-4.1-mini',
        inputTokens: 1,
        cachedInputTokens: 0,
        outputTokens: 1,
      }),
    ).toBeNull();
  });
});

it('clamps invalid token counters to prevent negative or fractional costs', () => {
  const config = {
    get: jest.fn((key: string) =>
      key.endsWith('_INPUT_USD_PER_MILLION')
        ? '1'
        : key.endsWith('_OUTPUT_USD_PER_MILLION')
          ? '2'
          : undefined,
    ),
  };
  const service = new AiUsagePricingService(config as unknown as ConfigService);

  expect(
    service.estimateUsd({
      provider: 'openai',
      model: 'gpt-4.1-mini',
      inputTokens: 1.9,
      cachedInputTokens: 100,
      outputTokens: -50,
    }),
  ).toBe('0.00000100');
});

it('treats non-finite token counters as zero', () => {
  const config = {
    get: jest.fn((key: string) =>
      key.endsWith('_INPUT_USD_PER_MILLION')
        ? '1'
        : key.endsWith('_OUTPUT_USD_PER_MILLION')
          ? '2'
          : undefined,
    ),
  };
  const service = new AiUsagePricingService(config as unknown as ConfigService);

  expect(
    service.estimateUsd({
      provider: 'openai',
      model: 'gpt-4.1-mini',
      inputTokens: Number.NaN,
      cachedInputTokens: Number.POSITIVE_INFINITY,
      outputTokens: 500,
    }),
  ).toBe('0.00100000');
});
