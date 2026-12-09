import { ConfigService } from '@nestjs/config';
import { ServiceUnavailableException } from '@nestjs/common';
import {
  AiProviderGateway,
  AiProviderResponseError,
} from './ai-provider.gateway';
import { AI_PROVIDER_DEFAULT_MODELS } from '../domain/ai-provider-defaults';

describe('AiProviderGateway', () => {
  const values: Record<string, string | undefined> = {};
  const config = {
    get: jest.fn((key: string) => values[key]),
  } as unknown as ConfigService;
  let gateway: AiProviderGateway;

  beforeEach(() => {
    jest.clearAllMocks();
    Object.keys(values).forEach((key) => delete values[key]);
    values.OPENAI_API_KEY = 'sk-test-key';
    values.OPENAI_MODEL = 'gpt-6-luna';
    gateway = new AiProviderGateway(config);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('reports configured providers without exposing API keys', () => {
    values.GEMINI_API_KEY = 'gemini-secret-key';
    values.GEMINI_MODEL = 'gemini-3.8-flash';
    values.GROQ_API_KEY = 'groq-secret-key';
    values.GROQ_MODEL = 'openai/gpt-oss-20b';

    expect(gateway.getProviderReadiness()).toEqual({
      primary: {
        provider: 'openai',
        model: 'gpt-6-luna',
        credentialConfigured: true,
        enabled: true,
        circuit: {
          state: 'CLOSED',
          failures: 0,
          successes: 0,
          requests: 0,
          openedAt: null,
          nextAttemptAt: null,
          lastSuccessAt: null,
          lastFailureAt: null,
          lastLatencyMs: null,
        },
      },
      fallbackPolicy: {
        enabled: false,
        dataSharingApproved: false,
        active: false,
      },
      fallbacks: [
        {
          provider: 'gemini',
          model: 'gemini-3.8-flash',
          credentialConfigured: true,
          modelConfigured: true,
          enabled: false,
          circuit: {
            state: 'CLOSED',
            failures: 0,
            successes: 0,
            requests: 0,
            openedAt: null,
            nextAttemptAt: null,
            lastSuccessAt: null,
            lastFailureAt: null,
            lastLatencyMs: null,
          },
        },
        {
          provider: 'groq',
          model: 'openai/gpt-oss-20b',
          credentialConfigured: true,
          modelConfigured: true,
          enabled: false,
          circuit: {
            state: 'CLOSED',
            failures: 0,
            successes: 0,
            requests: 0,
            openedAt: null,
            nextAttemptAt: null,
            lastSuccessAt: null,
            lastFailureAt: null,
            lastLatencyMs: null,
          },
        },
        {
          provider: 'openrouter',
          model: 'openrouter/free',
          credentialConfigured: false,
          modelConfigured: false,
          enabled: false,
          circuit: {
            state: 'CLOSED',
            failures: 0,
            successes: 0,
            requests: 0,
            openedAt: null,
            nextAttemptAt: null,
            lastSuccessAt: null,
            lastFailureAt: null,
            lastLatencyMs: null,
          },
        },
      ],
    });
  });

  it('preserves sanitized HTTP error diagnostics without exposing credentials', async () => {
    const providerKey = 'sk-abcdefghijklmnopqrstuvwxyz012345';
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 400,
      text: () =>
        Promise.resolve(
          JSON.stringify({
            error: {
              message: 'Invalid request using ' + providerKey,
              type: 'invalid_request_error',
              code: 'invalid_payload',
              param: 'input',
            },
          }),
        ),
      headers: {
        get: (name: string) =>
          name.toLowerCase() === 'x-request-id' ? 'req_diagnostic_123' : null,
      },
    } as unknown as Response);

    let thrown: unknown;
    try {
      await gateway.generate({
        instructions: 'Rules',
        input: [{ role: 'user', content: 'OK' }],
        maxOutputTokens: 8,
      });
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(ServiceUnavailableException);
    const cause = (thrown as ServiceUnavailableException & { cause?: Error })
      .cause as Error & {
      toDiagnosticRecord?: () => Record<string, unknown>;
    };
    expect(cause.toDiagnosticRecord?.()).toMatchObject({
      provider: 'openai',
      model: 'gpt-6-luna',
      status: 400,
      type: 'invalid_request_error',
      code: 'invalid_payload',
      parameter: 'input',
      requestId: 'req_diagnostic_123',
    });
    expect(cause.message).not.toContain(providerKey);
    expect(JSON.stringify(cause.toDiagnosticRecord?.())).not.toContain(
      providerKey,
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('uses OpenAI as the primary provider and reports token usage', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          output: [
            { content: [{ type: 'output_text', text: 'Resposta principal.' }] },
          ],
          usage: {
            input_tokens: 120,
            output_tokens: 30,
            input_tokens_details: { cached_tokens: 20 },
          },
        }),
    } as Response);

    const result = await gateway.generate({
      instructions: 'Regras do agente.',
      input: [{ role: 'user', content: 'OlÃ¡' }],
      maxOutputTokens: 100,
    });

    expect(result).toMatchObject({
      text: 'Resposta principal.',
      provider: 'openai',
      model: 'gpt-6-luna',
      inputTokens: 120,
      cachedInputTokens: 20,
      outputTokens: 30,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://api.openai.com/v1/responses',
    );
  });

  it('uses Gemini fallback only after explicit data-sharing approval', async () => {
    values.AI_FREE_PROVIDER_FALLBACK_ENABLED = 'true';
    values.AI_FREE_PROVIDER_DATA_SHARING_APPROVED = 'true';
    values.GEMINI_API_KEY = 'gemini-test-key-123456789';
    values.GEMINI_MODEL = 'gemini-2.5-flash-lite';

    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        json: () => Promise.resolve({}),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            choices: [{ message: { content: 'Resposta alternativa.' } }],
            usage: { prompt_tokens: 90, completion_tokens: 20 },
          }),
      } as Response);

    const result = await gateway.generate({
      instructions: 'Regras do agente.',
      input: [{ role: 'user', content: 'OlÃ¡' }],
      maxOutputTokens: 100,
    });

    expect(result).toMatchObject({
      text: 'Resposta alternativa.',
      provider: 'gemini',
      model: 'gemini-2.5-flash-lite',
      inputTokens: 90,
      outputTokens: 20,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe(
      'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    );
  });

  it('does not send conversation content to free providers without both approvals', async () => {
    values.AI_FREE_PROVIDER_FALLBACK_ENABLED = 'true';
    values.GEMINI_API_KEY = 'gemini-test-key-123456789';
    values.GEMINI_MODEL = 'gemini-2.5-flash-lite';
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 503,
      json: () => Promise.resolve({}),
    } as Response);

    await expect(
      gateway.generate({
        instructions: 'Private system instructions.',
        input: [{ role: 'user', content: 'Private message.' }],
        maxOutputTokens: 100,
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    {
      provider: 'groq',
      key: 'GROQ_API_KEY',
      modelKey: 'GROQ_MODEL',
      model: 'openai/gpt-oss-20b',
      endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    },
    {
      provider: 'openrouter',
      key: 'OPENROUTER_API_KEY',
      modelKey: 'OPENROUTER_MODEL',
      model: 'openrouter/free',
      endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    },
  ])('routes to $provider when OpenAI is unavailable', async (candidate) => {
    values.AI_FREE_PROVIDER_FALLBACK_ENABLED = 'true';
    values.AI_FREE_PROVIDER_DATA_SHARING_APPROVED = 'true';
    values[candidate.key] = 'provider-test-key-123456789';
    values[candidate.modelKey] = candidate.model;
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        json: () => Promise.resolve({}),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            choices: [{ message: { content: 'Fallback response.' } }],
          }),
      } as Response);

    const result = await gateway.generate({
      instructions: 'Approved prompt.',
      input: [{ role: 'user', content: 'Hello' }],
      maxOutputTokens: 50,
    });

    expect(result.provider).toBe(candidate.provider);
    expect(fetchMock.mock.calls[1][0]).toBe(candidate.endpoint);
  });

  it('allows free providers as the only configured route when approved', () => {
    delete values.OPENAI_API_KEY;
    values.AI_FREE_PROVIDER_FALLBACK_ENABLED = 'true';
    values.AI_FREE_PROVIDER_DATA_SHARING_APPROVED = 'true';
    values.GROQ_API_KEY = 'groq-test-key-123456789';
    values.GROQ_MODEL = 'openai/gpt-oss-20b';

    expect(gateway.hasAvailableProvider()).toBe(true);
  });

  // Behaviour change (homologation 2026-11-28): a missing *_MODEL no longer
  // disables a provider silently. The gateway now resolves the same default
  // model that the integrations catalog displays, removing the divergence
  // between the configured and the effectively selected model.
  it('resolves the shared catalog default model when the model variable is missing', async () => {
    delete values.OPENAI_API_KEY;
    values.AI_FREE_PROVIDER_FALLBACK_ENABLED = 'true';
    values.AI_FREE_PROVIDER_DATA_SHARING_APPROVED = 'true';
    values.OPENROUTER_API_KEY = 'openrouter-test-key-123456789';

    expect(gateway.hasAvailableProvider()).toBe(true);
    const readiness = gateway.getProviderReadiness();
    const openrouter = readiness.fallbacks.find(
      (item) => item.provider === 'openrouter',
    );
    expect(openrouter).toMatchObject({
      model: AI_PROVIDER_DEFAULT_MODELS.openrouter,
      modelConfigured: false,
      enabled: true,
    });

    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          choices: [{ message: { content: 'ok' }, finish_reason: 'stop' }],
        }),
    } as Response);
    const result = await gateway.generate({
      instructions: 'Synthetic rules',
      input: [{ role: 'user', content: 'Synthetic ping' }],
      maxOutputTokens: 16,
    });
    expect(result.model).toBe(AI_PROVIDER_DEFAULT_MODELS.openrouter);
    const body = JSON.parse(fetchMock.mock.calls[0][1]?.body as string) as {
      model: string;
    };
    expect(body.model).toBe(AI_PROVIDER_DEFAULT_MODELS.openrouter);
  });

  it('uses the configured GEMINI_MODEL when present', () => {
    values.GEMINI_API_KEY = 'gemini-test-key-123456789';
    values.GEMINI_MODEL = 'gemini-3.5-flash-lite';
    const gemini = gateway
      .getProviderReadiness()
      .fallbacks.find((item) => item.provider === 'gemini');
    expect(gemini).toMatchObject({
      model: 'gemini-3.5-flash-lite',
      modelConfigured: true,
      enabled: false,
    });
  });

  it('rejects a chat completion truncated by the token limit and falls back without retrying it', async () => {
    delete values.OPENAI_API_KEY;
    values.AI_FREE_PROVIDER_FALLBACK_ENABLED = 'true';
    values.AI_FREE_PROVIDER_DATA_SHARING_APPROVED = 'true';
    values.GEMINI_API_KEY = 'gemini-test-key-123456789';
    values.GROQ_API_KEY = 'groq-test-key-123456789';
    gateway.configureRetryPolicy({
      maxRetriesPerProvider: 2,
      retryBaseDelayMs: 10,
    });
    const warn = jest
      .spyOn(
        (gateway as unknown as { logger: { warn: (...a: unknown[]) => void } })
          .logger,
        'warn',
      )
      .mockImplementation(() => undefined);

    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            choices: [
              {
                message: { content: 'Resposta cortada no meio da fr' },
                finish_reason: 'length',
              },
            ],
          }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            choices: [
              {
                message: { content: 'Resposta completa.' },
                finish_reason: 'stop',
              },
            ],
          }),
      } as Response);

    const result = await gateway.generate({
      instructions: 'PROMPT-SECRETO-SINTETICO',
      input: [{ role: 'user', content: 'DADO-PESSOAL-SINTETICO' }],
      maxOutputTokens: 32,
    });

    expect(result).toMatchObject({
      provider: 'groq',
      text: 'Resposta completa.',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).toContain('TRUNCATED');
    expect(logged).not.toContain('PROMPT-SECRETO-SINTETICO');
    expect(logged).not.toContain('DADO-PESSOAL-SINTETICO');
    expect(logged).not.toContain('gemini-test-key-123456789');
    expect(logged).not.toContain('cortada');
  });

  it('rejects an OpenAI response marked incomplete by max_output_tokens', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          status: 'incomplete',
          incomplete_details: { reason: 'max_output_tokens' },
          output: [{ content: [{ type: 'output_text', text: 'Parcial' }] }],
          usage: { input_tokens: 10, output_tokens: 8 },
        }),
    } as Response);

    let thrown: unknown;
    try {
      await gateway.generate({
        instructions: 'Rules',
        input: [{ role: 'user', content: 'Hello' }],
        maxOutputTokens: 8,
      });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(ServiceUnavailableException);
    const cause = (thrown as { cause?: unknown }).cause;
    expect(cause).toBeInstanceOf(AiProviderResponseError);
    expect((cause as AiProviderResponseError).reason).toBe('TRUNCATED');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    { label: 'empty content', content: '   ', reason: 'EMPTY' },
    {
      label: 'oversized content',
      content: 'x'.repeat(4097),
      reason: 'OVERSIZED',
    },
  ])('classifies $label as $reason', async ({ content, reason }) => {
    delete values.OPENAI_API_KEY;
    values.AI_FREE_PROVIDER_FALLBACK_ENABLED = 'true';
    values.AI_FREE_PROVIDER_DATA_SHARING_APPROVED = 'true';
    values.GEMINI_API_KEY = 'gemini-test-key-123456789';
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          choices: [{ message: { content }, finish_reason: 'stop' }],
        }),
    } as Response);

    let thrown: unknown;
    try {
      await gateway.generate({
        instructions: 'Rules',
        input: [{ role: 'user', content: 'Hello' }],
        maxOutputTokens: 8,
      });
    } catch (error) {
      thrown = error;
    }
    const cause = (thrown as { cause?: unknown }).cause;
    expect(cause).toBeInstanceOf(AiProviderResponseError);
    expect((cause as AiProviderResponseError).reason).toBe(reason);
  });

  it('opens the primary circuit after three transient failures and skips it', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 503,
      json: () => Promise.resolve({}),
    } as Response);
    const request = {
      instructions: 'Rules',
      input: [{ role: 'user' as const, content: 'Hello' }],
      maxOutputTokens: 50,
    };
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await expect(gateway.generate(request)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    }
    expect(gateway.getProviderReadiness().primary.circuit.state).toBe('OPEN');
    const callsBefore = fetchMock.mock.calls.length;
    await expect(gateway.generate(request)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(fetchMock).toHaveBeenCalledTimes(callsBefore);
  });

  it('does not route content to fallback providers after a non-retryable 401', async () => {
    values.AI_FREE_PROVIDER_FALLBACK_ENABLED = 'true';
    values.AI_FREE_PROVIDER_DATA_SHARING_APPROVED = 'true';
    values.GEMINI_API_KEY = 'gemini-test-key-123456789';
    values.GEMINI_MODEL = 'gemini-2.5-flash-lite';
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 401,
      json: () => Promise.resolve({}),
    } as Response);
    await expect(
      gateway.generate({
        instructions: 'Private rules',
        input: [{ role: 'user', content: 'Private content' }],
        maxOutputTokens: 50,
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('shares one deadline across tool-enabled provider fallbacks', async () => {
    values.AI_FREE_PROVIDER_FALLBACK_ENABLED = 'true';
    values.AI_FREE_PROVIDER_DATA_SHARING_APPROVED = 'true';
    values.GEMINI_API_KEY = 'gemini-test-key-123456789';
    values.GEMINI_MODEL = 'gemini-2.5-flash-lite';

    let currentTime = 1_000_000;
    jest.spyOn(Date, 'now').mockImplementation(() => currentTime);
    const originalTimeout = AbortSignal.timeout.bind(AbortSignal);
    const timeoutSpy = jest
      .spyOn(AbortSignal, 'timeout')
      .mockImplementation((milliseconds) => originalTimeout(milliseconds));
    jest
      .spyOn(global, 'fetch')
      .mockImplementationOnce(() => {
        currentTime += 20_000;
        return Promise.resolve({
          ok: false,
          status: 503,
          json: () => Promise.resolve({}),
        } as Response);
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            choices: [{ message: { content: 'Fallback within deadline.' } }],
          }),
      } as Response);

    const tools = [
      {
        type: 'function' as const,
        name: 'knowledge_read_published',
        description: 'Read published knowledge',
        strict: true as const,
        parameters: {
          type: 'object',
          properties: {},
          additionalProperties: false,
        },
      },
    ];

    const result = await gateway.generateWithTools(
      {
        instructions: 'Rules',
        input: [{ role: 'user', content: 'Question' }],
        maxOutputTokens: 50,
      },
      tools,
      jest.fn(),
    );

    expect(result.text).toBe('Fallback within deadline.');
    expect(timeoutSpy.mock.calls.map(([milliseconds]) => milliseconds)).toEqual(
      [8_000, 5_000],
    );
  });

  it('executes compatible-provider function calls and returns the final assistant message', async () => {
    delete values.OPENAI_API_KEY;
    values.AI_FREE_PROVIDER_FALLBACK_ENABLED = 'true';
    values.AI_FREE_PROVIDER_DATA_SHARING_APPROVED = 'true';
    values.GEMINI_API_KEY = 'gemini-test-key-123456789';
    values.GEMINI_MODEL = 'gemini-2.5-flash-lite';
    const executeTool = jest
      .fn()
      .mockResolvedValue({ ok: true, data: [{ title: 'Preço' }] });
    const tools = [
      {
        type: 'function' as const,
        name: 'knowledge_read_published',
        description: 'Read published knowledge',
        strict: true as const,
        parameters: {
          type: 'object',
          properties: {},
          additionalProperties: false,
        },
      },
    ];
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            choices: [
              {
                message: {
                  content: null,
                  tool_calls: [
                    {
                      id: 'tool-call-1',
                      type: 'function',
                      function: {
                        name: 'knowledge_read_published',
                        arguments: '{}',
                      },
                    },
                  ],
                },
              },
            ],
            usage: { prompt_tokens: 80, completion_tokens: 12 },
          }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            choices: [{ message: { content: 'Resposta com base oficial.' } }],
            usage: { prompt_tokens: 100, completion_tokens: 20 },
          }),
      } as Response);

    const result = await gateway.generateWithTools(
      {
        instructions: 'Use ferramentas quando necessário.',
        input: [{ role: 'user', content: 'Qual o preço?' }],
        maxOutputTokens: 100,
      },
      tools,
      executeTool,
    );

    expect(result).toMatchObject({
      text: 'Resposta com base oficial.',
      provider: 'gemini',
      inputTokens: 180,
      outputTokens: 32,
    });
    expect(executeTool).toHaveBeenCalledWith('knowledge_read_published', '{}');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const followUp = JSON.parse(fetchMock.mock.calls[1][1]?.body as string) as {
      messages: Array<{
        role: string;
        tool_call_id?: string;
        content?: string;
      }>;
    };
    expect(
      followUp.messages.some(
        (message) =>
          message.role === 'tool' && message.tool_call_id === 'tool-call-1',
      ),
    ).toBe(true);
  });

  it('caps the number of tool calls per generated response', async () => {
    const executeTool = jest.fn().mockResolvedValue({ ok: true });
    const tools = [
      {
        type: 'function' as const,
        name: 'knowledge_read_published',
        description: 'Read published knowledge',
        strict: true as const,
        parameters: {
          type: 'object',
          properties: {},
          additionalProperties: false,
        },
      },
    ];
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          output: Array.from({ length: 5 }, (_, index) => ({
            type: 'function_call',
            call_id: 'call-' + index,
            name: 'knowledge_read_published',
            arguments: '{}',
          })),
        }),
    } as Response);

    await expect(
      gateway.generateWithTools(
        {
          instructions: 'Rules',
          input: [{ role: 'user', content: 'Read' }],
          maxOutputTokens: 100,
        },
        tools,
        executeTool,
      ),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(executeTool).not.toHaveBeenCalled();
  });

  it('registers a dynamic OpenAI-compatible provider, switches primary, and checks individual provider health', async () => {
    gateway.registerDynamicProvider({
      name: 'deepseek',
      displayName: 'DeepSeek V3',
      protocol: 'openai-chat-completions',
      apiKey: 'sk-deepseek-dynamic-key-1234567890',
      endpoint: 'https://api.deepseek.com/v1/chat/completions',
      model: 'deepseek-chat',
      priority: 1,
      isPrimary: true,
      enabled: true,
      estimatedInputCostUsdPerMillion: 0.14,
      estimatedOutputCostUsdPerMillion: 0.28,
    });

    const health = gateway.checkProviderHealth('deepseek');
    expect(health.configured).toBe(true);
    expect(health.enabled).toBe(true);
    expect(health.healthy).toBe(true);
    expect(health.reason).toBe('READY');

    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          choices: [
            { message: { content: 'Resposta via DeepSeek dinâmico.' } },
          ],
          usage: { prompt_tokens: 50, completion_tokens: 15 },
        }),
    } as Response);

    const result = await gateway.generate({
      instructions: 'System prompt.',
      input: [{ role: 'user', content: 'Teste dinâmico' }],
      maxOutputTokens: 100,
    });

    expect(result.provider).toBe('deepseek');
    expect(result.text).toBe('Resposta via DeepSeek dinâmico.');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.deepseek.com/v1/chat/completions',
      expect.anything(),
    );
  });

  it('enforces financial kill switch and per-customer / per-conversation budget limits', async () => {
    gateway.updateBudgetPolicy({
      dailyBudgetUsd: 0.0001,
      perCustomerDailyBudgetUsd: 0.00005,
      perConversationTokenLimit: 100,
    });

    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          output: [
            { content: [{ type: 'output_text', text: 'Primeira resposta.' }] },
          ],
          usage: { input_tokens: 80, output_tokens: 40 },
        }),
    } as Response);

    // First call consumes 120 tokens (> 100 conversation token limit)
    await gateway.generate({
      instructions: 'Rules',
      input: [{ role: 'user', content: 'Msg 1' }],
      maxOutputTokens: 50,
      customerId: 'cust-budget-1',
      conversationId: 'conv-budget-1',
    });

    // Second call on same conversation must be blocked by conversation token limit
    await expect(
      gateway.generate({
        instructions: 'Rules',
        input: [{ role: 'user', content: 'Msg 2' }],
        maxOutputTokens: 50,
        conversationId: 'conv-budget-1',
      }),
    ).rejects.toThrow(/conversa/);

    // Manual Kill Switch blocks all calls immediately
    gateway.setFinancialKillSwitch(true, 'Bloqueio manual de emergência');
    expect(gateway.hasAvailableProvider()).toBe(false);
    await expect(
      gateway.generate({
        instructions: 'Rules',
        input: [{ role: 'user', content: 'Msg 3' }],
        maxOutputTokens: 50,
      }),
    ).rejects.toThrow(/Kill Switch/);
  });

  it('retries transient failures with exponential backoff and jitter when retry policy is enabled', async () => {
    gateway.configureRetryPolicy({
      maxRetriesPerProvider: 1,
      retryBaseDelayMs: 10,
    });

    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        json: () => Promise.resolve({}),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            output: [
              {
                content: [
                  { type: 'output_text', text: 'Recuperado no retry.' },
                ],
              },
            ],
            usage: { input_tokens: 20, output_tokens: 10 },
          }),
      } as Response);

    const result = await gateway.generate({
      instructions: 'Rules',
      input: [{ role: 'user', content: 'Retry test' }],
      maxOutputTokens: 50,
    });

    expect(result.text).toBe('Recuperado no retry.');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
