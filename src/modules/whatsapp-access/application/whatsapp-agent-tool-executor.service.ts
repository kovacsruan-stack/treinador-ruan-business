import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import type { WhatsAppAgentToolName } from './whatsapp-agent-router.service';

export interface WhatsAppAgentToolDefinition {
  type: 'function';
  name: string;
  toolName: WhatsAppAgentToolName;
  description: string;
  strict: true;
  parameters: Record<string, unknown>;
}

export interface WhatsAppAgentToolContext {
  conversationId: string;
  customerId: string;
}

const TOOL_DEFINITIONS: Record<
  WhatsAppAgentToolName,
  WhatsAppAgentToolDefinition
> = {
  'knowledge.read_published': {
    type: 'function',
    name: 'knowledge_read_published',
    toolName: 'knowledge.read_published',
    description:
      'Consulta a base oficial de conhecimento publicada para responder dúvidas sobre produtos, preços, entrega e orientações aprovadas. Não recebe parâmetros.',
    strict: true,
    parameters: { type: 'object', properties: {}, additionalProperties: false },
  },
  'customer.read_order_summary': {
    type: 'function',
    name: 'customer_read_order_summary',
    toolName: 'customer.read_order_summary',
    description:
      'Consulta o resumo dos pedidos vinculados ao cliente autenticado desta conversa. Não recebe parâmetros.',
    strict: true,
    parameters: { type: 'object', properties: {}, additionalProperties: false },
  },
  'customer.read_access_status': {
    type: 'function',
    name: 'customer_read_access_status',
    toolName: 'customer.read_access_status',
    description:
      'Consulta o status e a validade do acesso WhatsApp do cliente autenticado desta conversa. Não recebe parâmetros.',
    strict: true,
    parameters: { type: 'object', properties: {}, additionalProperties: false },
  },
  'student.read_checkin_history': {
    type: 'function',
    name: 'student_read_checkin_history',
    toolName: 'student.read_checkin_history',
    description:
      'Consulta o histórico de acompanhamento e check-ins de pós-venda (7, 15, 30 dias) do aluno autenticado desta conversa. Não recebe parâmetros.',
    strict: true,
    parameters: { type: 'object', properties: {}, additionalProperties: false },
  },
};

const MAX_TOOL_OUTPUT_CHARACTERS = 6_000;

interface StudentCheckInSummaryRecord {
  type: string;
  status: string;
  scheduledFor: Date | string | null;
  respondedAt: Date | string | null;
  feedbackCategory: string | null;
  feedbackSummary: string | null;
}

interface StudentCheckInReaderDelegate {
  findMany(args: {
    where: { customerId: string };
    orderBy: Array<{ scheduledFor: 'desc' }>;
    take: number;
    select: {
      type: true;
      status: true;
      scheduledFor: true;
      respondedAt: true;
      feedbackCategory: true;
      feedbackSummary: true;
    };
  }): Promise<StudentCheckInSummaryRecord[]>;
}

interface PrismaWithStudentReader {
  studentCheckIn?: StudentCheckInReaderDelegate;
}

@Injectable()
export class WhatsAppAgentToolExecutor {
  constructor(private readonly prisma: PrismaService) {}

  getDefinitions(
    allowedTools: readonly WhatsAppAgentToolName[],
  ): WhatsAppAgentToolDefinition[] {
    const definitions: WhatsAppAgentToolDefinition[] = [];
    const seen = new Set<WhatsAppAgentToolName>();

    for (const name of allowedTools) {
      if (!Object.hasOwn(TOOL_DEFINITIONS, name) || seen.has(name)) {
        continue;
      }
      seen.add(name);
      definitions.push(TOOL_DEFINITIONS[name]);
    }

    return definitions;
  }

  async execute(input: {
    name: string;
    argumentsJson: string;
    allowedTools: readonly WhatsAppAgentToolName[];
    context: WhatsAppAgentToolContext;
  }): Promise<{ ok: boolean; data?: unknown; error?: string }> {
    if (
      !input.allowedTools.includes(input.name as WhatsAppAgentToolName) ||
      !Object.hasOwn(TOOL_DEFINITIONS, input.name)
    ) {
      return { ok: false, error: 'tool_not_allowed' };
    }
    if (!this.hasEmptyArguments(input.argumentsJson)) {
      return { ok: false, error: 'invalid_arguments' };
    }

    let data: unknown;
    switch (input.name as WhatsAppAgentToolName) {
      case 'knowledge.read_published':
        data = await this.readPublishedKnowledge();
        break;
      case 'customer.read_order_summary':
        data = await this.readOrderSummary(input.context.customerId);
        break;
      case 'customer.read_access_status':
        data = await this.readAccessStatus(input.context.customerId);
        break;
      case 'student.read_checkin_history':
        data = await this.readCheckInHistory(input.context.customerId);
        break;
      default:
        return { ok: false, error: 'tool_not_implemented' };
    }

    const serialized = JSON.stringify(data);
    if (serialized.length > MAX_TOOL_OUTPUT_CHARACTERS) {
      return {
        ok: true,
        data: {
          truncated: true,
          content: serialized.slice(0, MAX_TOOL_OUTPUT_CHARACTERS),
        },
      };
    }
    return { ok: true, data };
  }

  private hasEmptyArguments(argumentsJson: string): boolean {
    if (argumentsJson.length > 1_024) return false;
    try {
      const parsed: unknown = JSON.parse(argumentsJson);
      return (
        typeof parsed === 'object' &&
        parsed !== null &&
        !Array.isArray(parsed) &&
        Object.keys(parsed).length === 0
      );
    } catch {
      return false;
    }
  }

  private async readPublishedKnowledge(): Promise<
    Array<{ title: string; category: string; content: string; version: number }>
  > {
    const entries = await this.prisma.whatsAppKnowledgeEntry.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: [{ category: 'asc' }, { updatedAt: 'desc' }],
      take: 40,
      select: { title: true, category: true, content: true, version: true },
    });
    let remaining = MAX_TOOL_OUTPUT_CHARACTERS - 500;
    const result = [];
    for (const entry of entries) {
      if (remaining <= 0) break;
      const content = entry.content.slice(0, remaining);
      result.push({ ...entry, content });
      remaining -= content.length;
    }
    return result;
  }

  private async readOrderSummary(customerId: string): Promise<unknown> {
    const order = await this.prisma.order.findFirst({
      where: { customerId },
      orderBy: [{ createdAt: 'desc' }],
      select: {
        status: true,
        paidAt: true,
        items: {
          select: { productNameSnapshot: true, productCodeSnapshot: true },
        },
      },
    });
    if (!order) return { found: false };
    return {
      found: true,
      status: order.status,
      paidAt: order.paidAt?.toISOString() ?? null,
      products: order.items.map((item) => ({
        name: item.productNameSnapshot,
        code: item.productCodeSnapshot,
      })),
    };
  }

  private async readAccessStatus(customerId: string): Promise<unknown> {
    const access = await this.prisma.whatsAppAccess.findUnique({
      where: { customerId },
      select: { status: true, supportExpiresAt: true },
    });
    if (!access) return { found: false };
    return {
      found: true,
      status: access.status,
      supportExpiresAt: access.supportExpiresAt?.toISOString() ?? null,
    };
  }

  private async readCheckInHistory(customerId: string): Promise<unknown> {
    const delegate = (this.prisma as unknown as PrismaWithStudentReader)
      ?.studentCheckIn;
    if (delegate && typeof delegate.findMany === 'function') {
      try {
        const checkIns = await delegate.findMany({
          where: { customerId },
          orderBy: [{ scheduledFor: 'desc' }],
          take: 5,
          select: {
            type: true,
            status: true,
            scheduledFor: true,
            respondedAt: true,
            feedbackCategory: true,
            feedbackSummary: true,
          },
        });
        return {
          found: true,
          checkIns: checkIns.map((c) => ({
            type: c.type,
            status: c.status,
            scheduledFor: c.scheduledFor
              ? new Date(c.scheduledFor).toISOString()
              : null,
            respondedAt: c.respondedAt
              ? new Date(c.respondedAt).toISOString()
              : null,
            feedbackCategory: c.feedbackCategory,
            feedbackSummary: c.feedbackSummary,
          })),
        };
      } catch {
        // Fallback
      }
    }
    return { found: false, checkIns: [] };
  }
}
