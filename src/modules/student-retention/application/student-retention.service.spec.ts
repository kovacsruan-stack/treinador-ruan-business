import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import {
  StudentRetentionService,
  type StudentCheckInView,
} from './student-retention.service';

describe('StudentRetentionService', () => {
  let service: StudentRetentionService;
  let checkInsDb: Map<string, StudentCheckInView>;

  const mockUpsert = jest.fn();
  const mockFindMany = jest.fn();
  const mockFindFirst = jest.fn();
  const mockFindUnique = jest.fn();
  const mockUpdate = jest.fn<
    Promise<StudentCheckInView | null>,
    [{ where: { id: string }; data: Partial<StudentCheckInView> }]
  >();
  const mockUpdateMany = jest.fn();
  const mockCount = jest.fn();
  const mockAuditCreate = jest.fn<
    Promise<{ id: string }>,
    [{ data: { action: string; entityType?: string; entityId: string } }]
  >();
  const mockConversationUpdateMany = jest.fn();

  const mockPrisma = {
    studentCheckIn: {
      upsert: mockUpsert,
      findMany: mockFindMany,
      findFirst: mockFindFirst,
      findUnique: mockFindUnique,
      update: mockUpdate,
      updateMany: mockUpdateMany,
      count: mockCount,
    },
    auditLog: {
      create: mockAuditCreate,
    },
    whatsAppConversation: {
      updateMany: mockConversationUpdateMany,
    },
  };

  beforeEach(() => {
    checkInsDb = new Map();
    jest.clearAllMocks();

    mockUpsert.mockImplementation(
      (args: {
        where: { idempotencyKey: string };
        create: {
          id: string;
          customerId: string;
          orderId: string;
          journeyId: string;
          type: StudentCheckInView['type'];
          status?: StudentCheckInView['status'];
          channel?: string;
          scheduledFor: Date;
          idempotencyKey: string;
        };
        update: Record<string, unknown>;
      }) => {
        const key = args.where.idempotencyKey;
        let existing = Array.from(checkInsDb.values()).find(
          (c) => c.idempotencyKey === key,
        );
        if (existing) {
          if (args.update && Object.keys(args.update).length > 0) {
            existing = { ...existing, ...args.update, updatedAt: new Date() };
            checkInsDb.set(existing.id, existing);
          }
          return Promise.resolve(existing);
        }
        const created: StudentCheckInView = {
          id: args.create.id,
          customerId: args.create.customerId,
          orderId: args.create.orderId,
          journeyId: args.create.journeyId,
          type: args.create.type,
          status: args.create.status ?? 'SCHEDULED',
          channel: args.create.channel ?? 'WHATSAPP',
          scheduledFor: args.create.scheduledFor,
          attempts: 0,
          lastAttemptAt: null,
          sentAt: null,
          respondedAt: null,
          completedAt: null,
          feedbackCategory: null,
          feedbackSummary: null,
          internalNotes: null,
          idempotencyKey: args.create.idempotencyKey,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        checkInsDb.set(created.id, created);
        return Promise.resolve(created);
      },
    );

    mockFindMany.mockImplementation(
      (args: {
        where?: Prisma.StudentCheckInWhereInput;
        take?: number;
        skip?: number;
      }) => {
        let list = Array.from(checkInsDb.values());
        const where = args.where;
        if (where?.status) {
          list = list.filter((c) => c.status === where.status);
        }
        if (where?.type) {
          list = list.filter((c) => c.type === where.type);
        }
        if (where?.feedbackCategory) {
          list = list.filter(
            (c) => c.feedbackCategory === where.feedbackCategory,
          );
        }
        if (where?.customerId) {
          list = list.filter((c) => c.customerId === where.customerId);
        }
        if (where?.orderId) {
          list = list.filter((c) => c.orderId === where.orderId);
        }
        if (where?.respondedAt === null) {
          list = list.filter((c) => c.respondedAt === null);
        }
        const offset = args.skip ?? 0;
        const limit = args.take ?? list.length;
        return Promise.resolve(list.slice(offset, offset + limit));
      },
    );

    mockFindFirst.mockImplementation(
      (args: {
        where?: {
          customerId?: string;
          status?: string;
          respondedAt?: Date | null;
        };
      }) => {
        let list = Array.from(checkInsDb.values());
        if (args.where?.customerId) {
          list = list.filter((c) => c.customerId === args.where?.customerId);
        }
        if (args.where?.status) {
          list = list.filter((c) => c.status === args.where?.status);
        }
        if (args.where?.respondedAt === null) {
          list = list.filter((c) => c.respondedAt === null);
        }
        return Promise.resolve(list[0] ?? null);
      },
    );

    mockFindUnique.mockImplementation((args: { where: { id: string } }) => {
      return Promise.resolve(checkInsDb.get(args.where.id) ?? null);
    });

    mockUpdate.mockImplementation(
      (args: { where: { id: string }; data: Partial<StudentCheckInView> }) => {
        const item = checkInsDb.get(args.where.id);
        if (!item) return Promise.resolve(null);
        const updated = { ...item, ...args.data, updatedAt: new Date() };
        checkInsDb.set(args.where.id, updated);
        return Promise.resolve(updated);
      },
    );

    mockUpdateMany.mockImplementation(
      (args: {
        where?: {
          id?: string;
          orderId?: string;
          customerId?: string;
          status?: string | { in?: string[] };
          respondedAt?: Date | null;
        };
        data: Partial<StudentCheckInView>;
      }) => {
        let count = 0;
        for (const [id, item] of checkInsDb.entries()) {
          let matches = true;
          if (args.where?.id && item.id !== args.where.id) {
            matches = false;
          }
          if (args.where?.orderId && item.orderId !== args.where.orderId) {
            matches = false;
          }
          if (
            args.where?.customerId &&
            item.customerId !== args.where.customerId
          ) {
            matches = false;
          }
          if (
            typeof args.where?.status === 'string' &&
            item.status !== args.where.status
          ) {
            matches = false;
          }
          if (
            args.where?.status &&
            typeof args.where.status !== 'string' &&
            args.where.status.in &&
            !args.where.status.in.includes(item.status)
          ) {
            matches = false;
          }
          if (args.where?.respondedAt === null && item.respondedAt !== null) {
            matches = false;
          }
          if (matches) {
            checkInsDb.set(id, {
              ...item,
              ...args.data,
              updatedAt: new Date(),
            });
            count++;
          }
        }
        return Promise.resolve({ count });
      },
    );

    mockCount.mockImplementation(
      (args?: { where?: Prisma.StudentCheckInWhereInput }) => {
        let list = Array.from(checkInsDb.values());
        if (args?.where?.customerId) {
          list = list.filter((c) => c.customerId === args.where?.customerId);
        }
        if (args?.where?.status) {
          list = list.filter((c) => c.status === args.where?.status);
        }
        return Promise.resolve(list.length);
      },
    );

    mockAuditCreate.mockResolvedValue({ id: 'audit-1' });
    mockConversationUpdateMany.mockResolvedValue({ count: 1 });

    service = new StudentRetentionService(
      mockPrisma as unknown as PrismaService,
    );
  });

  describe('schedulePostPurchaseCheckIns (pure DB persistence & idempotency)', () => {
    it('schedules 7, 15 and 30 days check-ins via Prisma client upsert', async () => {
      const paidAt = new Date('2026-11-10T12:00:00.000Z');
      const input = {
        orderId: 'order-alpha',
        customerId: 'customer-alpha',
        journeyId: 'journey-alpha',
        paidAt,
      };

      const scheduled = await service.schedulePostPurchaseCheckIns(
        mockPrisma as unknown as PrismaService,
        input,
      );

      expect(scheduled).toHaveLength(3);
      expect(scheduled.map((s) => s.type)).toEqual([
        'DAY_7_ONBOARDING',
        'DAY_15_SATISFACTION',
        'DAY_30_RETENTION',
      ]);
      expect(scheduled.every((s) => s.status === 'SCHEDULED')).toBe(true);
      expect(mockUpsert).toHaveBeenCalledTimes(3);

      // Verify idempotency on second call
      const secondCall = await service.schedulePostPurchaseCheckIns(
        mockPrisma as unknown as PrismaService,
        input,
      );
      expect(secondCall).toHaveLength(3);
      expect(checkInsDb.size).toBe(3); // No duplicate rows created
    });

    it('propagates transaction error cleanly without in-memory fallback on database failure', async () => {
      const failingPrisma = {
        studentCheckIn: {
          upsert: jest
            .fn()
            .mockRejectedValue(new Error('PostgreSQL connection timeout')),
        },
        auditLog: { create: jest.fn() },
      };

      await expect(
        service.schedulePostPurchaseCheckIns(
          failingPrisma as unknown as Prisma.TransactionClient,
          {
            orderId: 'order-err',
            customerId: 'cust-err',
            journeyId: 'j-err',
            paidAt: new Date('2026-11-10T12:00:00.000Z'),
          },
        ),
      ).rejects.toThrow('PostgreSQL connection timeout');
    });

    it('rejects invalid or missing scheduling parameters fail-closed', async () => {
      await expect(
        service.schedulePostPurchaseCheckIns(
          mockPrisma as unknown as PrismaService,
          {
            orderId: '',
            customerId: 'cust-1',
            journeyId: 'j-1',
            paidAt: new Date(),
          },
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.schedulePostPurchaseCheckIns(
          mockPrisma as unknown as PrismaService,
          {
            orderId: 'ord-1',
            customerId: 'cust-1',
            journeyId: 'j-1',
            paidAt: new Date('invalid-date'),
          },
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('order-scoped check-in cancellation', () => {
    it('cancels SCHEDULED and READY check-ins on refund or dispute for an order', async () => {
      const paidAt = new Date('2026-11-10T12:00:00.000Z');
      await service.schedulePostPurchaseCheckIns(
        mockPrisma as unknown as PrismaService,
        {
          orderId: 'order-refund-test',
          customerId: 'customer-refund-test',
          journeyId: 'journey-refund-test',
          paidAt,
        },
      );

      const canceledCount = await service.cancelCheckInsForOrder(
        mockPrisma as unknown as PrismaService,
        'order-refund-test',
        'Estorno Stripe',
      );

      expect(canceledCount).toBe(3);
      expect(mockUpdateMany).toHaveBeenCalledWith({
        where: {
          orderId: 'order-refund-test',
          status: { in: ['SCHEDULED', 'READY'] },
        },
        data: {
          status: 'CANCELED',
          internalNotes: 'Cancelado automaticamente: Estorno Stripe',
        },
      });
      expect(mockAuditCreate).toHaveBeenCalled();
      const auditCall1 =
        mockAuditCreate.mock.calls[mockAuditCreate.mock.calls.length - 1]?.[0];
      expect(auditCall1?.data.action).toBe('STUDENT_CHECKINS_CANCELED');
      expect(auditCall1?.data.entityType).toBe('ORDER');
      expect(auditCall1?.data.entityId).toBe('order-refund-test');
    });

    it('cancels only the selected order and preserves another purchase from the same customer', async () => {
      const paidAt = new Date('2026-11-10T12:00:00.000Z');
      await service.schedulePostPurchaseCheckIns(
        mockPrisma as unknown as PrismaService,
        {
          orderId: 'order-subscription-linked',
          customerId: 'customer-with-two-orders',
          journeyId: 'journey-subscription-linked',
          paidAt,
        },
      );
      await service.schedulePostPurchaseCheckIns(
        mockPrisma as unknown as PrismaService,
        {
          orderId: 'order-independent-purchase',
          customerId: 'customer-with-two-orders',
          journeyId: 'journey-independent-purchase',
          paidAt,
        },
      );

      const canceledCount = await service.cancelCheckInsForOrder(
        mockPrisma as unknown as PrismaService,
        'order-subscription-linked',
        'Revogação restrita ao pedido vinculado',
      );

      expect(canceledCount).toBe(3);
      const independentOrderCheckIns = Array.from(checkInsDb.values()).filter(
        (checkIn) => checkIn.orderId === 'order-independent-purchase',
      );
      expect(independentOrderCheckIns).toHaveLength(3);
      expect(
        independentOrderCheckIns.every((item) => item.status === 'SCHEDULED'),
      ).toBe(true);
    });
  });

  describe('Inbound message processing rules (Strict SENT Association)', () => {
    it('does NOT bind inbound message when check-in is only in SCHEDULED or READY status', async () => {
      const paidAt = new Date('2026-11-10T12:00:00.000Z');
      await service.schedulePostPurchaseCheckIns(
        mockPrisma as unknown as PrismaService,
        {
          orderId: 'order-inbound-unready',
          customerId: 'cust-not-sent',
          journeyId: 'journey-inbound-unready',
          paidAt,
        },
      );

      // Check-ins are SCHEDULED. None are SENT.
      const result = await service.processStudentInboundFeedback({
        customerId: 'cust-not-sent',
        messageBody: 'Olá, bom dia! Gostei do treino.',
      });

      expect(result.processed).toBe(false);
      expect(result.checkInId).toBeNull();
      // Database update for checkIn must NOT have been called
      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it('binds inbound message ONLY when check-in is effectively SENT and awaiting response', async () => {
      const paidAt = new Date('2026-11-10T12:00:00.000Z');
      const [first] = await service.schedulePostPurchaseCheckIns(
        mockPrisma as unknown as PrismaService,
        {
          orderId: 'order-inbound-sent',
          customerId: 'cust-sent',
          journeyId: 'journey-inbound-sent',
          paidAt,
        },
      );

      // Manually set check-in to SENT
      const item = checkInsDb.get(first.id);
      if (item) {
        item.status = 'SENT';
        item.sentAt = new Date();
        checkInsDb.set(first.id, item);
      }

      const result = await service.processStudentInboundFeedback({
        customerId: 'cust-sent',
        messageBody: 'O treino está excelente, divisão ótima!',
      });

      expect(result.processed).toBe(true);
      expect(result.checkInId).toBe(first.id);
      expect(result.classification.category).toBe('SATISFIED');

      expect(mockUpdateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: first.id, status: 'SENT', respondedAt: null },
        }),
      );
      expect(checkInsDb.get(first.id)?.status).toBe('RESPONDED');
      expect(checkInsDb.get(first.id)?.feedbackCategory).toBe('SATISFIED');
    });

    it('ignores subsequent inbound messages if check-in was already responded to', async () => {
      const paidAt = new Date('2026-11-10T12:00:00.000Z');
      const [first] = await service.schedulePostPurchaseCheckIns(
        mockPrisma as unknown as PrismaService,
        {
          orderId: 'order-inbound-already-responded',
          customerId: 'cust-already-responded',
          journeyId: 'j-already-resp',
          paidAt,
        },
      );

      const item = checkInsDb.get(first.id);
      if (item) {
        item.status = 'RESPONDED';
        item.sentAt = new Date();
        item.respondedAt = new Date();
        checkInsDb.set(first.id, item);
      }

      const result = await service.processStudentInboundFeedback({
        customerId: 'cust-already-responded',
        messageBody: 'Outra mensagem depois de já ter respondido.',
      });

      expect(result.processed).toBe(false);
      expect(result.checkInId).toBeNull();
    });
  });

  describe('Inbound correlation ambiguity and conversation isolation', () => {
    it('does not associate an inbound message when two sent check-ins await a response', async () => {
      const paidAt = new Date('2026-11-10T12:00:00.000Z');
      const [first] = await service.schedulePostPurchaseCheckIns(
        mockPrisma as unknown as PrismaService,
        {
          orderId: 'order-ambiguous-a',
          customerId: 'customer-ambiguous',
          journeyId: 'journey-ambiguous-a',
          paidAt,
        },
      );
      const [second] = await service.schedulePostPurchaseCheckIns(
        mockPrisma as unknown as PrismaService,
        {
          orderId: 'order-ambiguous-b',
          customerId: 'customer-ambiguous',
          journeyId: 'journey-ambiguous-b',
          paidAt,
        },
      );

      for (const checkIn of [first, second]) {
        const item = checkInsDb.get(checkIn.id);
        if (item) {
          item.status = 'SENT';
          item.sentAt = new Date();
          checkInsDb.set(checkIn.id, item);
        }
      }

      const result = await service.processStudentInboundFeedback({
        customerId: 'customer-ambiguous',
        messageBody: 'Gostei bastante do acompanhamento.',
      });

      expect(result.processed).toBe(false);
      expect(result.checkInId).toBeNull();
      expect(checkInsDb.get(first.id)?.status).toBe('SENT');
      expect(checkInsDb.get(second.id)?.status).toBe('SENT');
      expect(mockUpdateMany).not.toHaveBeenCalled();
    });

    it('correlates only within the inbound customer conversation', async () => {
      const paidAt = new Date('2026-11-10T12:00:00.000Z');
      const [customerACheckIn] = await service.schedulePostPurchaseCheckIns(
        mockPrisma as unknown as PrismaService,
        {
          orderId: 'order-conversation-a',
          customerId: 'customer-conversation-a',
          journeyId: 'journey-conversation-a',
          paidAt,
        },
      );
      const [customerBCheckIn] = await service.schedulePostPurchaseCheckIns(
        mockPrisma as unknown as PrismaService,
        {
          orderId: 'order-conversation-b',
          customerId: 'customer-conversation-b',
          journeyId: 'journey-conversation-b',
          paidAt,
        },
      );

      for (const checkIn of [customerACheckIn, customerBCheckIn]) {
        const item = checkInsDb.get(checkIn.id);
        if (item) {
          item.status = 'SENT';
          item.sentAt = new Date();
          checkInsDb.set(checkIn.id, item);
        }
      }

      const result = await service.processStudentInboundFeedback({
        customerId: 'customer-conversation-a',
        messageBody: 'O acesso está funcionando muito bem.',
      });

      expect(result.processed).toBe(true);
      expect(result.checkInId).toBe(customerACheckIn.id);
      expect(checkInsDb.get(customerACheckIn.id)?.status).toBe('RESPONDED');
      expect(checkInsDb.get(customerBCheckIn.id)?.status).toBe('SENT');
    });
  });

  describe('Clinical safety, triage, and human takeover', () => {
    it('blocks AI automation and activates human takeover on clinical or injury signals', async () => {
      const paidAt = new Date('2026-11-10T12:00:00.000Z');
      const [first] = await service.schedulePostPurchaseCheckIns(
        mockPrisma as unknown as PrismaService,
        {
          orderId: 'order-clinical-guard',
          customerId: 'cust-clinical',
          journeyId: 'j-clinical',
          paidAt,
        },
      );

      const item = checkInsDb.get(first.id);
      if (item) {
        item.status = 'SENT';
        item.sentAt = new Date();
        checkInsDb.set(first.id, item);
      }

      const result = await service.processStudentInboundFeedback({
        customerId: 'cust-clinical',
        messageBody:
          'Estou sentindo uma dor aguda e fisgada no joelho ao agachar.',
      });

      expect(result.processed).toBe(true);
      expect(result.classification.isClinicalSignal).toBe(true);
      expect(result.classification.requiresHumanReview).toBe(true);
      expect(result.classification.urgency).toBe('CRITICAL');

      expect(mockConversationUpdateMany).toHaveBeenCalledWith({
        where: { customerId: 'cust-clinical' },
        data: {
          status: 'HUMAN_PENDING',
          automationEnabled: false,
        },
      });

      expect(mockAuditCreate).toHaveBeenCalled();
      const auditCall3 =
        mockAuditCreate.mock.calls[mockAuditCreate.mock.calls.length - 1]?.[0];
      expect(auditCall3?.data.action).toBe('CHECKIN_HUMAN_ATTENTION_TRIGGERED');
      expect(auditCall3?.data.entityId).toBe(first.id);
    });

    it('enforces administrative takeover and validates status transition rules', async () => {
      const paidAt = new Date('2026-11-10T12:00:00.000Z');
      const [first] = await service.schedulePostPurchaseCheckIns(
        mockPrisma as unknown as PrismaService,
        {
          orderId: 'order-takeover',
          customerId: 'cust-takeover',
          journeyId: 'j-takeover',
          paidAt,
        },
      );

      // Invalid transition: SCHEDULED directly to COMPLETED must throw
      await expect(
        service.updateCheckIn(
          first.id,
          { status: 'COMPLETED' },
          { actorType: 'STAFF', actorId: 'admin' },
        ),
      ).rejects.toThrow(BadRequestException);

      // Valid transition with human takeover
      const updated = await service.updateCheckIn(
        first.id,
        {
          status: 'READY',
          takeover: true,
          internalNotes: 'Aluno transferido para atendimento do Ruan',
        },
        { actorType: 'STAFF', actorId: 'ruan-personal' },
      );

      expect(updated.status).toBe('READY');
      expect(mockConversationUpdateMany).toHaveBeenCalledWith({
        where: { customerId: 'cust-takeover' },
        data: {
          status: 'HUMAN_PENDING',
          automationEnabled: false,
          humanAssignedTo: 'ruan-personal',
        },
      });
    });
  });

  describe('Customer isolation', () => {
    it('isolates check-ins between different customers cleanly', async () => {
      const paidAt = new Date('2026-11-10T12:00:00.000Z');
      await service.schedulePostPurchaseCheckIns(
        mockPrisma as unknown as PrismaService,
        {
          orderId: 'order-cust-a',
          customerId: 'customer-aaa',
          journeyId: 'j-aaa',
          paidAt,
        },
      );
      await service.schedulePostPurchaseCheckIns(
        mockPrisma as unknown as PrismaService,
        {
          orderId: 'order-cust-b',
          customerId: 'customer-bbb',
          journeyId: 'j-bbb',
          paidAt,
        },
      );

      const listA = await service.listCheckIns({ customerId: 'customer-aaa' });
      expect(listA.total).toBe(3);
      expect(listA.items.every((c) => c.customerId === 'customer-aaa')).toBe(
        true,
      );

      const listB = await service.listCheckIns({ customerId: 'customer-bbb' });
      expect(listB.total).toBe(3);
      expect(listB.items.every((c) => c.customerId === 'customer-bbb')).toBe(
        true,
      );
    });
  });

  describe('getRetentionMetrics', () => {
    it('calculates metrics from database records directly', async () => {
      const paidAt = new Date('2026-11-10T12:00:00.000Z');
      const [first, second] = await service.schedulePostPurchaseCheckIns(
        mockPrisma as unknown as PrismaService,
        {
          orderId: 'order-m',
          customerId: 'cust-m',
          journeyId: 'j-m',
          paidAt,
        },
      );

      const item1 = checkInsDb.get(first.id);
      if (item1) {
        item1.status = 'RESPONDED';
        item1.feedbackCategory = 'SATISFIED';
        item1.respondedAt = new Date();
        checkInsDb.set(first.id, item1);
      }

      const item2 = checkInsDb.get(second.id);
      if (item2) {
        item2.status = 'RESPONDED';
        item2.feedbackCategory = 'DISSATISFIED';
        item2.respondedAt = new Date();
        checkInsDb.set(second.id, item2);
      }

      mockFindMany.mockResolvedValueOnce(Array.from(checkInsDb.values()));

      const metrics = await service.getRetentionMetrics();
      expect(metrics.totalCheckIns).toBe(3);
      expect(metrics.byStatus.RESPONDED).toBe(2);
      expect(metrics.byCategory.SATISFIED).toBe(1);
      expect(metrics.byCategory.DISSATISFIED).toBe(1);
      expect(metrics.attentionRequiredCount).toBe(1);
    });
  });
});
