import { ConfigService } from '@nestjs/config';
import { ServiceUnavailableException } from '@nestjs/common';
import { AiProviderGateway } from './ai-provider.gateway';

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
          model: null,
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

  it('does not consider a free provider available when its model is missing', () => {
    delete values.OPENAI_API_KEY;
    values.AI_FREE_PROVIDER_FALLBACK_ENABLED = 'true';
    values.AI_FREE_PROVIDER_DATA_SHARING_APPROVED = 'true';
    values.OPENROUTER_API_KEY = 'openrouter-test-key-123456789';

    expect(gateway.hasAvailableProvider()).toBe(false);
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
});
