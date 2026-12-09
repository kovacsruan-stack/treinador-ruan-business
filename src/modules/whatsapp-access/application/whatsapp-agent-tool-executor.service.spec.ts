import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { WhatsAppAgentToolExecutor } from './whatsapp-agent-tool-executor.service';

describe('WhatsAppAgentToolExecutor', () => {
  const prisma = {
    whatsAppKnowledgeEntry: { findMany: jest.fn() },
    order: { findFirst: jest.fn() },
    whatsAppAccess: { findUnique: jest.fn() },
    studentCheckIn: { findMany: jest.fn() },
  };
  const executor = new WhatsAppAgentToolExecutor(
    prisma as unknown as PrismaService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('exposes only definitions included in the backend allowlist', () => {
    const definitions = executor.getDefinitions([
      'knowledge.read_published',
      'customer.read_order_summary',
    ]);
    expect(definitions.map((item) => item.name)).toEqual([
      'knowledge_read_published',
      'customer_read_order_summary',
    ]);
    expect(definitions[0].parameters).toEqual({
      type: 'object',
      properties: {},
      additionalProperties: false,
    });
  });

  it('ignores inherited and duplicate tool names in runtime allowlists', () => {
    const definitions = executor.getDefinitions([
      'knowledge.read_published',
      'knowledge.read_published',
      'toString',
      '__proto__',
    ] as never);

    expect(definitions).toHaveLength(1);
    expect(definitions[0].name).toBe('knowledge_read_published');
  });

  it('rejects tools outside the role allowlist', async () => {
    const result = await executor.execute({
      name: 'customer.read_access_status',
      argumentsJson: '{}',
      allowedTools: ['knowledge.read_published'],
      context: { conversationId: 'conv-1', customerId: 'customer-1' },
    });
    expect(result).toEqual({ ok: false, error: 'tool_not_allowed' });
    expect(prisma.whatsAppAccess.findUnique).not.toHaveBeenCalled();
  });

  it.each(['[]', 'null', '{"customerId":"other"}', 'not-json', '{"x":1}'])(
    'rejects unsafe arguments: %s',
    async (argumentsJson) => {
      const result = await executor.execute({
        name: 'customer.read_order_summary',
        argumentsJson,
        allowedTools: ['customer.read_order_summary'],
        context: { conversationId: 'conv-1', customerId: 'customer-1' },
      });
      expect(result).toEqual({ ok: false, error: 'invalid_arguments' });
      expect(prisma.order.findFirst).not.toHaveBeenCalled();
    },
  );

  it('scopes order reads to the customer from authenticated conversation context', async () => {
    prisma.order.findFirst.mockResolvedValue({
      status: 'PAID',
      paidAt: new Date('2026-11-20T12:00:00.000Z'),
      items: [{ productNameSnapshot: 'Treino', productCodeSnapshot: 'TR-1' }],
    });
    const result = await executor.execute({
      name: 'customer.read_order_summary',
      argumentsJson: '{}',
      allowedTools: ['customer.read_order_summary'],
      context: {
        conversationId: 'conv-1',
        customerId: 'customer-authenticated',
      },
    });
    expect(prisma.order.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { customerId: 'customer-authenticated' },
      }),
    );
    expect(result).toEqual({
      ok: true,
      data: {
        found: true,
        status: 'PAID',
        paidAt: '2026-11-20T12:00:00.000Z',
        products: [{ name: 'Treino', code: 'TR-1' }],
      },
    });
  });

  it('queries only published knowledge entries', async () => {
    prisma.whatsAppKnowledgeEntry.findMany.mockResolvedValue([
      { title: 'Preço', category: 'OFFER', content: 'Conteúdo', version: 2 },
    ]);
    const result = await executor.execute({
      name: 'knowledge.read_published',
      argumentsJson: '{}',
      allowedTools: ['knowledge.read_published'],
      context: { conversationId: 'conv-1', customerId: 'customer-1' },
    });
    expect(prisma.whatsAppKnowledgeEntry.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'PUBLISHED' },
        take: 40,
      }),
    );
    expect(result).toEqual({
      ok: true,
      data: [
        { title: 'Preço', category: 'OFFER', content: 'Conteúdo', version: 2 },
      ],
    });
  });

  it('caps the serialized result returned by a tool', async () => {
    prisma.whatsAppKnowledgeEntry.findMany.mockResolvedValue([
      {
        title: 'T'.repeat(7_000),
        category: 'DOC',
        content: 'z'.repeat(7_000),
        version: 1,
      },
    ]);
    const result = await executor.execute({
      name: 'knowledge.read_published',
      argumentsJson: '{}',
      allowedTools: ['knowledge.read_published'],
      context: { conversationId: 'conv-1', customerId: 'customer-1' },
    });
    expect(result.ok).toBe(true);
    expect(result.data).toMatchObject({ truncated: true });
    expect(JSON.stringify(result.data).length).toBeLessThanOrEqual(6_100);
  });

  it('reads student check-in history safely for authenticated student', async () => {
    prisma.studentCheckIn.findMany.mockResolvedValue([
      {
        type: 'DAY_7_ONBOARDING',
        status: 'RESPONDED',
        scheduledFor: new Date('2026-11-17T12:00:00.000Z'),
        respondedAt: new Date('2026-11-17T15:00:00.000Z'),
        feedbackCategory: 'SATISFIED',
        feedbackSummary: 'Tudo ótimo com os treinos',
      },
    ]);

    const result = await executor.execute({
      name: 'student.read_checkin_history',
      argumentsJson: '{}',
      allowedTools: ['student.read_checkin_history'],
      context: { conversationId: 'conv-1', customerId: 'customer-1' },
    });

    expect(result.ok).toBe(true);
    expect(result.data).toEqual({
      found: true,
      checkIns: [
        {
          type: 'DAY_7_ONBOARDING',
          status: 'RESPONDED',
          scheduledFor: '2026-11-17T12:00:00.000Z',
          respondedAt: '2026-11-17T15:00:00.000Z',
          feedbackCategory: 'SATISFIED',
          feedbackSummary: 'Tudo ótimo com os treinos',
        },
      ],
    });
  });
});
