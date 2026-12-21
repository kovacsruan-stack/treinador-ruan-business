import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';

export interface LgpdRetentionPolicyConfig {
  webhookEventsDays: number;
  rateLimitBucketsHours: number;
  inactiveLeadsDays: number;
  conversationLogsDays: number;
  fiscalOrdersYears: number;
}

export interface ExternalSharingEvaluationInput {
  target: 'meta_capi' | 'openai_primary' | 'ai_fallback_provider';
  hasMarketingOrAdConsent?: boolean;
  hasOptOut?: boolean;
  containsHealthOrInjuryData?: boolean;
  fallbackEnabled?: boolean;
  dataSharingApproved?: boolean;
}

export interface ExternalSharingEvaluationResult {
  allowed: boolean;
  target: string;
  reason: string;
  policyRule: string;
}

@Injectable()
export class LgpdGovernanceService {
  private retentionPolicy: LgpdRetentionPolicyConfig = {
    webhookEventsDays: 90,
    rateLimitBucketsHours: 24,
    inactiveLeadsDays: 365,
    conversationLogsDays: 180,
    fiscalOrdersYears: 5,
  };

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  getPolicySummary(): {
    policyVersion: string;
    updatedAt: string;
    purposes: Array<{
      purpose: string;
      legalBasis: string;
      description: string;
      externalSharingAllowed: boolean;
      requiresExplicitOptIn: boolean;
    }>;
    retentionPolicy: LgpdRetentionPolicyConfig;
    externalSharingControls: {
      freeAiFallbackEnabled: boolean;
      freeAiDataSharingApproved: boolean;
      healthDataExternalBlockEnforced: true;
      metaCapiRequiresExplicitConsent: true;
    };
    subjectRightsEndpoints: string[];
  } {
    const fallbackEnabled =
      this.config.get<string>('AI_FREE_PROVIDER_FALLBACK_ENABLED') === 'true';
    const dataSharingApproved =
      this.config.get<string>('AI_FREE_PROVIDER_DATA_SHARING_APPROVED') ===
      'true';

    return {
      policyVersion: 'lgpd-governance-2026.11',
      updatedAt: new Date().toISOString(),
      purposes: [
        {
          purpose: 'TRANSACTIONAL_WHATSAPP',
          legalBasis: 'LGPD Art. 7º, V (Execução de contrato / atendimento)',
          description:
            'Envio de link de acesso, triagem pós-compra e suporte operacional solicitado pelo cliente.',
          externalSharingAllowed: true,
          requiresExplicitOptIn: true,
        },
        {
          purpose: 'MARKETING_COMMUNICATION',
          legalBasis: 'LGPD Art. 7º, I (Consentimento específico do titular)',
          description:
            'Comunicações promocionais, nutrição de leads e ofertas comerciais com opt-out imediato (PARAR).',
          externalSharingAllowed: false,
          requiresExplicitOptIn: true,
        },
        {
          purpose: 'AD_TRACKING',
          legalBasis:
            'LGPD Art. 7º, I (Consentimento para atribuição de anúncios)',
          description:
            'Compartilhamento de eventos de conversão (Lead/Purchase) com Meta Conversions API.',
          externalSharingAllowed: true,
          requiresExplicitOptIn: true,
        },
        {
          purpose: 'HEALTH_DATA_REVIEW',
          legalBasis:
            'LGPD Art. 11 (Dados pessoais sensíveis — proteção de saúde e revisão humana)',
          description:
            'Sinais de dor, lesão ou condição clínica detectados no atendimento: bloqueio imediato de IA externa e encaminhamento exclusivo ao treinador.',
          externalSharingAllowed: false,
          requiresExplicitOptIn: true,
        },
      ],
      retentionPolicy: { ...this.retentionPolicy },
      externalSharingControls: {
        freeAiFallbackEnabled: fallbackEnabled,
        freeAiDataSharingApproved: dataSharingApproved,
        healthDataExternalBlockEnforced: true,
        metaCapiRequiresExplicitConsent: true,
      },
      subjectRightsEndpoints: [
        'GET /api/v1/admin/lgpd/policy',
        'POST /api/v1/admin/lgpd/export',
        'POST /api/v1/admin/lgpd/anonymize',
        'POST /api/v1/admin/lgpd/retention/run',
      ],
    };
  }

  updateRetentionPolicy(
    input: Partial<LgpdRetentionPolicyConfig>,
  ): LgpdRetentionPolicyConfig {
    if (input.webhookEventsDays !== undefined) {
      if (
        !Number.isInteger(input.webhookEventsDays) ||
        input.webhookEventsDays < 7 ||
        input.webhookEventsDays > 3650
      ) {
        throw new BadRequestException(
          'webhookEventsDays deve estar entre 7 e 3650 dias.',
        );
      }
      this.retentionPolicy.webhookEventsDays = input.webhookEventsDays;
    }
    if (input.rateLimitBucketsHours !== undefined) {
      if (
        !Number.isInteger(input.rateLimitBucketsHours) ||
        input.rateLimitBucketsHours < 1 ||
        input.rateLimitBucketsHours > 720
      ) {
        throw new BadRequestException(
          'rateLimitBucketsHours deve estar entre 1 e 720 horas.',
        );
      }
      this.retentionPolicy.rateLimitBucketsHours = input.rateLimitBucketsHours;
    }
    if (input.inactiveLeadsDays !== undefined) {
      if (
        !Number.isInteger(input.inactiveLeadsDays) ||
        input.inactiveLeadsDays < 30 ||
        input.inactiveLeadsDays > 3650
      ) {
        throw new BadRequestException(
          'inactiveLeadsDays deve estar entre 30 e 3650 dias.',
        );
      }
      this.retentionPolicy.inactiveLeadsDays = input.inactiveLeadsDays;
    }
    return { ...this.retentionPolicy };
  }

  evaluateExternalSharing(
    input: ExternalSharingEvaluationInput,
  ): ExternalSharingEvaluationResult {
    if (input.containsHealthOrInjuryData) {
      return {
        allowed: false,
        target: input.target,
        reason:
          'Bloqueado: dados sensíveis de saúde/lesão nunca podem ser enviados a provedores externos de IA ou marketing.',
        policyRule: 'LGPD_ART_11_SENSITIVE_HEALTH_GUARD',
      };
    }

    if (input.hasOptOut) {
      return {
        allowed: false,
        target: input.target,
        reason:
          'Bloqueado: o titular registrou opt-out / revogação de consentimento.',
        policyRule: 'LGPD_ART_8_REVOCATION_ENFORCED',
      };
    }

    if (input.target === 'meta_capi') {
      if (!input.hasMarketingOrAdConsent) {
        return {
          allowed: false,
          target: input.target,
          reason:
            'Bloqueado: compartilhamento com Meta CAPI exige consentimento explícito de atribuição/marketing.',
          policyRule: 'LGPD_ART_7_I_EXPLICIT_AD_CONSENT',
        };
      }
      return {
        allowed: true,
        target: input.target,
        reason:
          'Autorizado mediante consentimento ativo e ausência de opt-out.',
        policyRule: 'LGPD_ART_7_I_EXPLICIT_AD_CONSENT',
      };
    }

    if (input.target === 'ai_fallback_provider') {
      const fallbackEnabled =
        input.fallbackEnabled ??
        this.config.get<string>('AI_FREE_PROVIDER_FALLBACK_ENABLED') === 'true';
      const dataSharingApproved =
        input.dataSharingApproved ??
        this.config.get<string>('AI_FREE_PROVIDER_DATA_SHARING_APPROVED') ===
          'true';

      if (!fallbackEnabled || !dataSharingApproved) {
        return {
          allowed: false,
          target: input.target,
          reason:
            'Bloqueado: envio de dados a provedor de IA secundário/fallback exige autorização explícita de compartilhamento de dados.',
          policyRule: 'AI_FALLBACK_DATA_SHARING_GATE',
        };
      }
      return {
        allowed: true,
        target: input.target,
        reason:
          'Autorizado: fallback habilitado, compartilhamento aprovado e contexto sanitizado.',
        policyRule: 'AI_FALLBACK_DATA_SHARING_GATE',
      };
    }

    return {
      allowed: true,
      target: input.target,
      reason: 'Provedor primário autorizado com contexto comercial sanitizado.',
      policyRule: 'PRIMARY_PROCESSOR_SANITIZED_CONTEXT',
    };
  }

  async exportSubjectData(input: {
    customerId?: string;
    leadId?: string;
    phoneE164?: string;
    email?: string;
    actorId?: string;
  }): Promise<Record<string, unknown>> {
    const customerId = input.customerId?.trim();
    const leadId = input.leadId?.trim();
    const phoneE164 = input.phoneE164?.trim();
    const email = input.email?.trim().toLowerCase();

    if (!customerId && !leadId && !phoneE164 && !email) {
      throw new BadRequestException(
        'Informe customerId, leadId, phoneE164 ou email para exportar os dados do titular.',
      );
    }

    const customer =
      customerId || phoneE164
        ? await this.prisma.customer.findFirst({
            where: {
              ...(customerId ? { id: customerId } : {}),
              ...(phoneE164 ? { phoneE164 } : {}),
            },
            select: {
              id: true,
              name: true,
              email: true,
              phoneE164: true,
              whatsappOptInAt: true,
              whatsappMarketingConsentAt: true,
              whatsappMarketingOptOutAt: true,
              metaMarketingConsentAt: true,
              metaMarketingOptOutAt: true,
              createdAt: true,
              updatedAt: true,
              consentEvents: {
                orderBy: { occurredAt: 'desc' },
                select: {
                  id: true,
                  purpose: true,
                  channel: true,
                  action: true,
                  source: true,
                  policyVersion: true,
                  occurredAt: true,
                },
              },
              orders: {
                select: {
                  id: true,
                  status: true,
                  currency: true,
                  total: true,
                  paidAt: true,
                  createdAt: true,
                },
              },
              protocolAccesses: {
                select: {
                  id: true,
                  status: true,
                  source: true,
                  assignedAt: true,
                },
              },
            },
          })
        : null;

    const leads = await this.prisma.lead.findMany({
      where: {
        OR: [
          ...(leadId ? [{ id: leadId }] : []),
          ...(phoneE164 ? [{ phoneE164 }] : []),
          ...(email ? [{ email }] : []),
          ...(customer?.phoneE164 ? [{ phoneE164: customer.phoneE164 }] : []),
        ],
      },
      select: {
        id: true,
        name: true,
        email: true,
        phoneE164: true,
        source: true,
        status: true,
        marketingConsentAt: true,
        contactChannel: true,
        qualificationData: true,
        createdAt: true,
        consentEvents: {
          orderBy: { occurredAt: 'desc' },
          select: {
            id: true,
            purpose: true,
            channel: true,
            action: true,
            source: true,
            policyVersion: true,
            occurredAt: true,
          },
        },
      },
    });

    if (!customer && leads.length === 0) {
      throw new NotFoundException(
        'Nenhum registro de titular encontrado para os critérios informados.',
      );
    }

    const subjectReferenceHash = createHash('sha256')
      .update(
        [
          customer?.id ?? '',
          leads.map((l) => l.id).join(','),
          phoneE164 ?? '',
          email ?? '',
        ].join('|'),
      )
      .digest('hex')
      .slice(0, 24);

    await this.prisma.auditLog.create({
      data: {
        actorType: 'STAFF',
        actorId: input.actorId?.trim() || 'local-admin',
        action: 'LGPD_SUBJECT_DATA_EXPORTED',
        entityType: 'DataSubject',
        entityId: customer?.id ?? leads[0]?.id ?? subjectReferenceHash,
        metadata: {
          subjectReferenceHash,
          hasCustomerRecord: Boolean(customer),
          leadCount: leads.length,
          exportedAt: new Date().toISOString(),
        },
      },
    });

    return {
      exportedAt: new Date().toISOString(),
      policyVersion: 'lgpd-governance-2026.11',
      subjectReferenceHash,
      customer: customer
        ? {
            ...customer,
            orders: customer.orders.map((o) => ({
              ...o,
              total: String(o.total),
            })),
          }
        : null,
      leads,
    };
  }

  async anonymizeOrDeleteSubject(input: {
    customerId?: string;
    leadId?: string;
    reason: string;
    mode?: 'ANONYMIZE' | 'DELETE_IF_ELIGIBLE';
    actorId?: string;
  }): Promise<{
    subjectReferenceHash: string;
    actionExecuted: 'ANONYMIZED' | 'DELETED';
    preservedFiscalOrders: number;
    canceledFollowUps: number;
    revokedConsents: boolean;
  }> {
    const customerId = input.customerId?.trim();
    const leadId = input.leadId?.trim();
    const reason = input.reason?.trim() ?? '';

    if (!customerId && !leadId) {
      throw new BadRequestException(
        'Informe customerId ou leadId para executar anonimização/exclusão LGPD.',
      );
    }
    if (reason.length < 5 || reason.length > 300) {
      throw new BadRequestException(
        'Informe a justificativa da solicitação do titular (5 a 300 caracteres).',
      );
    }

    const actorId = input.actorId?.trim() || 'local-admin';
    const subjectReferenceHash = createHash('sha256')
      .update(`${customerId ?? ''}:${leadId ?? ''}:${randomUUID()}`)
      .digest('hex')
      .slice(0, 24);

    return await this.prisma.$transaction(
      async (tx) => {
        let preservedFiscalOrders = 0;
        let canceledFollowUps = 0;
        let actionExecuted: 'ANONYMIZED' | 'DELETED' = 'ANONYMIZED';

        if (customerId) {
          const customer = await tx.customer.findUnique({
            where: { id: customerId },
            select: {
              id: true,
              phoneE164: true,
              _count: { select: { orders: true } },
              whatsappConversation: { select: { id: true } },
            },
          });
          if (!customer) {
            throw new NotFoundException('Cliente não encontrado.');
          }
          preservedFiscalOrders = customer._count.orders;

          const anonymizedPhone =
            '+5500' +
            createHash('sha256')
              .update(customer.id)
              .digest('hex')
              .replace(/\D/g, '')
              .padEnd(11, '0')
              .slice(0, 11);

          await tx.customer.update({
            where: { id: customer.id },
            data: {
              name: 'TITULAR ANONIMIZADO LGPD',
              email: null,
              phoneE164: anonymizedPhone,
              whatsappOptInAt: null,
              whatsappMarketingOptOutAt: new Date(),
              metaMarketingOptOutAt: new Date(),
              metaCtwaClid: null,
              metaPageId: null,
            },
          });

          if (customer.whatsappConversation) {
            const convId = customer.whatsappConversation.id;
            await tx.whatsAppConversation.update({
              where: { id: convId },
              data: {
                status: 'CLOSED',
                automationEnabled: false,
                qualificationData: Prisma.DbNull,
              },
            });
            await tx.whatsAppConversationMessage.updateMany({
              where: { conversationId: convId },
              data: {
                body: '[CONTEÚDO ANONIMIZADO POR SOLICITAÇÃO LGPD]',
                metadata: Prisma.DbNull,
              },
            });
            await tx.whatsAppOutbox.updateMany({
              where: {
                conversationId: convId,
                status: { in: ['PENDING', 'PROCESSING'] },
              },
              data: {
                status: 'FAILED',
                body: '[ANONIMIZADO]',
                lastError: 'Cancelado por anonimização LGPD do titular.',
              },
            });
          }
        }

        if (leadId) {
          const lead = await tx.lead.findUnique({
            where: { id: leadId },
            select: {
              id: true,
              _count: { select: { orders: true } },
            },
          });
          if (!lead) {
            throw new NotFoundException('Lead não encontrado.');
          }

          const canceled = await tx.leadFollowUp.updateMany({
            where: { leadId: lead.id, status: 'PENDING' },
            data: {
              status: 'CANCELED',
              canceledAt: new Date(),
              note: 'Cancelado por solicitação LGPD do titular.',
            },
          });
          canceledFollowUps = canceled.count;

          if (
            input.mode === 'DELETE_IF_ELIGIBLE' &&
            lead._count.orders === 0 &&
            !customerId
          ) {
            await tx.leadFollowUp.deleteMany({ where: { leadId: lead.id } });
            await tx.leadConsentEvent.deleteMany({
              where: { leadId: lead.id },
            });
            await tx.lead.delete({ where: { id: lead.id } });
            actionExecuted = 'DELETED';
          } else {
            preservedFiscalOrders += lead._count.orders;
            await tx.lead.update({
              where: { id: lead.id },
              data: {
                name: 'LEAD ANONIMIZADO LGPD',
                email: null,
                phoneE164: null,
                fbclid: null,
                qualificationData: Prisma.DbNull,
                status: 'LOST',
              },
            });
          }
        }

        await tx.auditLog.create({
          data: {
            actorType: 'STAFF',
            actorId,
            action:
              actionExecuted === 'DELETED'
                ? 'LGPD_SUBJECT_DELETED'
                : 'LGPD_SUBJECT_ANONYMIZED',
            entityType: 'DataSubject',
            entityId: subjectReferenceHash,
            metadata: {
              subjectReferenceHash,
              actionExecuted,
              preservedFiscalOrders,
              canceledFollowUps,
              reason,
              legalNote:
                preservedFiscalOrders > 0
                  ? 'Registros financeiros preservados de forma anonimizada por obrigação legal/fiscal (LGPD Art. 16, I).'
                  : 'Dados pessoais removidos/anonimizados integralmente.',
            },
          },
        });

        return {
          subjectReferenceHash,
          actionExecuted,
          preservedFiscalOrders,
          canceledFollowUps,
          revokedConsents: true,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async executeRetentionCleanup(
    options: { dryRun?: boolean; actorId?: string } = {},
  ): Promise<{
    dryRun: boolean;
    policy: LgpdRetentionPolicyConfig;
    expiredRateLimitBuckets: number;
    expiredProcessedWebhooks: number;
    executedAt: string;
  }> {
    const dryRun = options.dryRun !== false;
    const now = new Date();
    const rateLimitCutoff = new Date(
      now.getTime() - this.retentionPolicy.rateLimitBucketsHours * 3600_000,
    );
    const webhookCutoff = new Date(
      now.getTime() - this.retentionPolicy.webhookEventsDays * 86400_000,
    );

    const [expiredBuckets, expiredWebhooks] = await Promise.all([
      this.prisma.apiRateLimitBucket.count({
        where: { expiresAt: { lt: rateLimitCutoff } },
      }),
      this.prisma.webhookEvent.count({
        where: {
          status: 'COMPLETED',
          processedAt: { not: null, lt: webhookCutoff },
        },
      }),
    ]);

    if (!dryRun) {
      await Promise.all([
        this.prisma.apiRateLimitBucket.deleteMany({
          where: { expiresAt: { lt: rateLimitCutoff } },
        }),
        this.prisma.webhookEvent.deleteMany({
          where: {
            status: 'COMPLETED',
            processedAt: { not: null, lt: webhookCutoff },
          },
        }),
      ]);
    }

    await this.prisma.auditLog.create({
      data: {
        actorType: 'STAFF',
        actorId: options.actorId?.trim() || 'local-admin',
        action: dryRun
          ? 'LGPD_RETENTION_DRY_RUN'
          : 'LGPD_RETENTION_PURGE_EXECUTED',
        entityType: 'RetentionPolicy',
        entityId: 'global',
        metadata: {
          dryRun,
          expiredRateLimitBuckets: expiredBuckets,
          expiredProcessedWebhooks: expiredWebhooks,
          policy: { ...this.retentionPolicy },
        },
      },
    });

    return {
      dryRun,
      policy: { ...this.retentionPolicy },
      expiredRateLimitBuckets: expiredBuckets,
      expiredProcessedWebhooks: expiredWebhooks,
      executedAt: now.toISOString(),
    };
  }
}
