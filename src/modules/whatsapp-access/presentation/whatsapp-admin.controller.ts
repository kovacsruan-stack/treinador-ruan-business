import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
  Query,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IsIn, IsString, Length } from 'class-validator';
import { InternalApiKeyGuard } from '../../../shared/presentation/guards/internal-api-key.guard';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { ConversationOrchestratorService } from '../application/conversation-orchestrator.service';
import { AiProviderGateway } from '../application/ai-provider.gateway';

class KnowledgeEntryDto {
  @IsString()
  @Length(3, 160)
  title!: string;

  @IsString()
  @Length(2, 60)
  category!: string;

  @IsString()
  @Length(10, 12000)
  content!: string;
}

class KnowledgeStatusDto {
  @IsIn(['PUBLISHED', 'DRAFT', 'ARCHIVED'])
  status!: 'PUBLISHED' | 'DRAFT' | 'ARCHIVED';
}

@Controller('internal/whatsapp')
@UseGuards(InternalApiKeyGuard)
export class WhatsAppAdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly conversations: ConversationOrchestratorService,
    private readonly aiProviders: AiProviderGateway,
  ) {}

  @Get('conversations')
  async listConversations(): Promise<unknown> {
    return await this.prisma.whatsAppConversation.findMany({
      orderBy: [{ lastMessageAt: 'desc' }, { updatedAt: 'desc' }],
      take: 100,
      select: {
        id: true,
        status: true,
        automationEnabled: true,
        lastMessageAt: true,
        lastIntent: true,
        customer: { select: { id: true, phoneE164: true } },
        _count: { select: { messages: true } },
      },
    });
  }

  @Get('conversations/:id/messages')
  async getConversationMessages(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<unknown> {
    const conversation = await this.prisma.whatsAppConversation.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!conversation)
      throw new BadRequestException('Conversa não encontrada.');
    return this.prisma.whatsAppConversationMessage.findMany({
      where: { conversationId: id },
      orderBy: { occurredAt: 'asc' },
      take: 500,
      select: {
        id: true,
        direction: true,
        status: true,
        body: true,
        occurredAt: true,
        intent: true,
      },
    });
  }

  @Post('conversations/:id/takeover')
  async takeover(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<{ updated: true }> {
    await this.conversations.takeOver(id, 'internal-admin');
    return { updated: true };
  }

  @Post('conversations/:id/resume')
  async resume(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<{ updated: true }> {
    await this.conversations.resumeAutomation(id, 'internal-admin');
    return { updated: true };
  }

  @Get('ai-providers')
  getAiProviderReadiness(): ReturnType<
    AiProviderGateway['getProviderReadiness']
  > {
    return this.aiProviders.getProviderReadiness();
  }

  @Get('ai-usage')
  async getAiUsage(@Query('days') daysRaw = '30'): Promise<unknown> {
    const days = Number(daysRaw);
    if (!Number.isInteger(days) || days < 1 || days > 90) {
      throw new BadRequestException('O per?odo deve estar entre 1 e 90 dias.');
    }
    const from = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const where = { createdAt: { gte: from } };
    const [groups, totals] = await Promise.all([
      this.prisma.aiUsageRecord.groupBy({
        by: ['provider', 'model'],
        where,
        _sum: {
          inputTokens: true,
          cachedInputTokens: true,
          outputTokens: true,
          estimatedCostUsd: true,
        },
        _avg: { latencyMs: true },
        _count: { _all: true },
        orderBy: [{ provider: 'asc' }, { model: 'asc' }],
      }),
      this.prisma.aiUsageRecord.aggregate({
        where,
        _sum: {
          inputTokens: true,
          cachedInputTokens: true,
          outputTokens: true,
          estimatedCostUsd: true,
        },
        _count: { _all: true },
      }),
    ]);
    return { from, days, totals, providers: groups };
  }
  @Get('knowledge')
  async listKnowledge(): Promise<unknown> {
    return await this.prisma.whatsAppKnowledgeEntry.findMany({
      orderBy: [{ status: 'asc' }, { category: 'asc' }, { updatedAt: 'desc' }],
      take: 200,
    });
  }

  @Post('knowledge')
  async createKnowledge(@Body() body: KnowledgeEntryDto): Promise<unknown> {
    this.validateKnowledgeEntry(body);

    return await this.prisma.$transaction(
      async (tx) => {
        const created = await tx.whatsAppKnowledgeEntry.create({
          data: {
            title: body.title.trim(),
            category: body.category.trim().toUpperCase(),
            content: body.content.trim(),
            createdBy: 'internal-admin',
            updatedBy: 'internal-admin',
          },
        });

        await tx.auditLog.create({
          data: {
            actorType: 'STAFF',
            actorId: 'internal-admin',
            action: 'WHATSAPP_KNOWLEDGE_CREATED',
            entityType: 'WhatsAppKnowledgeEntry',
            entityId: created.id,
            metadata: {
              category: created.category,
              version: created.version,
              status: created.status,
            },
          },
        });

        return created;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  @Patch('knowledge/:id')
  async updateKnowledge(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: KnowledgeEntryDto,
  ): Promise<unknown> {
    this.validateKnowledgeEntry(body);

    return await this.prisma.$transaction(
      async (tx) => {
        const current = await tx.whatsAppKnowledgeEntry.findUnique({
          where: { id },
          select: { id: true, version: true },
        });
        if (!current) throw new BadRequestException('Conteúdo não encontrado.');

        const updated = await tx.whatsAppKnowledgeEntry.update({
          where: { id },
          data: {
            title: body.title.trim(),
            category: body.category.trim().toUpperCase(),
            content: body.content.trim(),
            status: 'DRAFT',
            version: { increment: 1 },
            updatedBy: 'internal-admin',
            publishedAt: null,
          },
        });

        await tx.auditLog.create({
          data: {
            actorType: 'STAFF',
            actorId: 'internal-admin',
            action: 'WHATSAPP_KNOWLEDGE_UPDATED',
            entityType: 'WhatsAppKnowledgeEntry',
            entityId: id,
            metadata: {
              previousVersion: current.version,
              version: updated.version,
              status: updated.status,
              category: updated.category,
            },
          },
        });

        return updated;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  @Post('knowledge/:id/status')
  async updateKnowledgeStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: KnowledgeStatusDto,
  ): Promise<unknown> {
    if (!body || !['PUBLISHED', 'DRAFT', 'ARCHIVED'].includes(body.status)) {
      throw new BadRequestException('Status de conhecimento inválido.');
    }

    return await this.prisma.$transaction(
      async (tx) => {
        const current = await tx.whatsAppKnowledgeEntry.findUnique({
          where: { id },
        });
        if (!current) throw new BadRequestException('Conteúdo não encontrado.');
        if (current.status === body.status) return current;

        const updated = await tx.whatsAppKnowledgeEntry.update({
          where: { id },
          data: {
            status: body.status,
            version: { increment: 1 },
            updatedBy: 'internal-admin',
            publishedAt: body.status === 'PUBLISHED' ? new Date() : null,
          },
        });

        await tx.auditLog.create({
          data: {
            actorType: 'STAFF',
            actorId: 'internal-admin',
            action:
              body.status === 'PUBLISHED'
                ? 'WHATSAPP_KNOWLEDGE_PUBLISHED'
                : body.status === 'ARCHIVED'
                  ? 'WHATSAPP_KNOWLEDGE_ARCHIVED'
                  : 'WHATSAPP_KNOWLEDGE_UNPUBLISHED',
            entityType: 'WhatsAppKnowledgeEntry',
            entityId: id,
            metadata: {
              previousStatus: current.status,
              status: updated.status,
              previousVersion: current.version,
              version: updated.version,
            },
          },
        });

        return updated;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private validateKnowledgeEntry(body: KnowledgeEntryDto): void {
    if (
      !body ||
      typeof body.title !== 'string' ||
      body.title.trim().length < 3 ||
      body.title.length > 160 ||
      typeof body.category !== 'string' ||
      body.category.trim().length < 2 ||
      body.category.length > 60 ||
      typeof body.content !== 'string' ||
      body.content.trim().length < 10 ||
      body.content.length > 12000
    ) {
      throw new BadRequestException('Título, categoria ou conteúdo inválido.');
    }
  }
}
