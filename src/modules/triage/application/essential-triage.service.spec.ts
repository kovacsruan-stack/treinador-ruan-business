import { EssentialTriageService } from './essential-triage.service';
import { EssentialTriageRepository } from './essential-triage.repository';
import {
  EssentialTriageAnswers,
  EssentialTrainingExperience,
} from '../domain/essential-triage.policy';
import {
  ProtocolObjective,
  TrainingLocation,
} from '../../catalog/domain/catalog.types';

describe('EssentialTriageService', () => {
  const answers: EssentialTriageAnswers = {
    objective: ProtocolObjective.HYPERTROPHY,
    trainingLocation: TrainingLocation.GYM,
    experience: EssentialTrainingExperience.BEGINNER,
    trainingDays: 3,
  };

  it('persists triage through the repository for a paid order', async () => {
    const expected = {
      id: 'submission-id',
      orderId: 'order-id',
      customerId: 'customer-id',
      status: 'AWAITING_PROTOCOL' as const,
      selectedProtocolCode: null,
      createdAt: new Date('2026-11-23T12:00:00.000Z'),
    };
    const repository: jest.Mocked<EssentialTriageRepository> = {
      submitForPaidOrder: jest.fn().mockResolvedValue(expected),
      listAwaitingProtocol: jest.fn().mockResolvedValue([]),
      assignPublishedProtocol: jest.fn().mockResolvedValue(expected),
    };
    const service = new EssentialTriageService(repository);

    await expect(
      service.submitForPaidOrder('order-id', answers),
    ).resolves.toEqual(expected);
    expect(repository.submitForPaidOrder.mock.calls).toEqual([
      ['order-id', answers],
    ]);
  });

  it('rejects a blank order identifier before repository access', async () => {
    const repository: jest.Mocked<EssentialTriageRepository> = {
      submitForPaidOrder: jest.fn(),
      listAwaitingProtocol: jest.fn().mockResolvedValue([]),
      assignPublishedProtocol: jest.fn(),
    };
    const service = new EssentialTriageService(repository);

    await expect(service.submitForPaidOrder('  ', answers)).rejects.toThrow(
      'Identificador do pedido invalido.',
    );
    expect(repository.submitForPaidOrder.mock.calls).toHaveLength(0);
  });
});
