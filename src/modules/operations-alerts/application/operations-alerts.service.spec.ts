import { OperationsAlertsService } from './operations-alerts.service';
import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';

interface AlertAuditCall {
  data: {
    actorType: string;
    action: string;
    entityType: string;
    entityId: string;
    metadata: Record<string, unknown>;
  };
}

interface TypedCreateMock {
  mock: { calls: Array<[AlertAuditCall]> };
}

describe('OperationsAlertsService', () => {
  const prisma = {
    order: { count: jest.fn(), findMany: jest.fn() },
    essentialTriageSubmission: { count: jest.fn() },
    whatsAppOutbox: { count: jest.fn(), groupBy: jest.fn() },
    whatsAppInboundJob: { count: jest.fn(), groupBy: jest.fn() },
    webhookEvent: { count: jest.fn(), groupBy: jest.fn(), findMany: jest.fn() },
    metaLeadEvent: { count: jest.fn(), groupBy: jest.fn() },
    aiUsageRecord: { aggregate: jest.fn() },
    auditLog: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      count: jest.fn(),
    },
  };
  let service: OperationsAlertsService;

  beforeEach(() => {
    jest.clearAllMocks();
    for (const model of [
      prisma.order,
      prisma.essentialTriageSubmission,
      prisma.whatsAppOutbox,
      prisma.whatsAppInboundJob,
      prisma.webhookEvent,
      prisma.metaLeadEvent,
    ]) {
      model.count.mockResolvedValue(0);
    }
    prisma.auditLog.findMany.mockResolvedValue([]);
    prisma.auditLog.findFirst.mockResolvedValue(null);
    prisma.auditLog.create.mockResolvedValue({ id: 'audit-1' });
    prisma.auditLog.count.mockResolvedValue(0);
    prisma.webhookEvent.findMany.mockResolvedValue([]);
    prisma.order.findMany.mockResolvedValue([]);
    service = new OperationsAlertsService(prisma as unknown as PrismaService);
  });

  it('does not create operational alerts when all monitored conditions are healthy', async () => {
    await service.evaluate();
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('opens an alert with a correlation id and no customer data', async () => {
    prisma.order.count.mockResolvedValueOnce(2);
    await service.evaluate();

    const calls = (prisma.auditLog.create as unknown as TypedCreateMock).mock
      .calls;
    const event = calls[0]?.[0];
    expect(event?.data.actorType).toBe('SYSTEM');
    expect(event?.data.action).toBe('OPERATIONS_ALERT_OPENED');
    expect(event?.data.entityType).toBe('OPERATIONS_ALERT');
    expect(event?.data.entityId).toBe('orders.paid_without_journey');
    expect(event?.data.metadata.severity).toBe('critical');
    expect(event?.data.metadata.count).toBe(2);
    expect(typeof event?.data.metadata.correlationId).toBe('string');

    expect(JSON.stringify(calls)).not.toContain('phone');
    expect(JSON.stringify(calls)).not.toContain('email');
  });

  it('does not reopen an acknowledged alert while its condition remains unchanged', async () => {
    prisma.order.count.mockResolvedValueOnce(2);
    prisma.auditLog.findMany.mockResolvedValueOnce([
      {
        action: 'OPERATIONS_ALERT_ACKNOWLEDGED',
        entityId: 'orders.paid_without_journey',
        metadata: {
          count: 2,
          severity: 'critical',
          title: 'Pagamento sem jornada',
        },
      },
    ]);
    await service.evaluate();
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('resolves an acknowledged alert when its condition clears', async () => {
    prisma.auditLog.findMany.mockResolvedValueOnce([
      {
        action: 'OPERATIONS_ALERT_ACKNOWLEDGED',
        entityId: 'orders.paid_without_journey',
        metadata: {
          count: 2,
          severity: 'critical',
          title: 'Pagamento sem jornada',
        },
      },
    ]);
    await service.evaluate();

    const calls = (prisma.auditLog.create as unknown as TypedCreateMock).mock
      .calls;
    expect(calls[0]?.[0].data.action).toBe('OPERATIONS_ALERT_RESOLVED');
    expect(calls[0]?.[0].data.entityId).toBe('orders.paid_without_journey');
  });

  it('waits for an active alert evaluation before module shutdown completes', async () => {
    let releaseQuery!: () => void;
    let notifyQueryStarted!: () => void;
    const queryGate = new Promise<void>((resolve) => {
      releaseQuery = resolve;
    });
    const queryStarted = new Promise<void>((resolve) => {
      notifyQueryStarted = resolve;
    });
    prisma.order.count.mockImplementationOnce(async () => {
      notifyQueryStarted();
      await queryGate;
      return 0;
    });

    const evaluation = service.evaluate();
    await queryStarted;
    let shutdownFinished = false;
    const shutdown = service.onModuleDestroy().then(() => {
      shutdownFinished = true;
    });
    await Promise.resolve();
    expect(shutdownFinished).toBe(false);

    releaseQuery();
    await Promise.all([evaluation, shutdown]);
    expect(shutdownFinished).toBe(true);
  });

  it('acknowledges only known alert keys', async () => {
    await expect(service.acknowledge('unknown.key')).rejects.toThrow(
      'Identificador de alerta inválido.',
    );
    expect(prisma.auditLog.findFirst).not.toHaveBeenCalled();
  });
});
