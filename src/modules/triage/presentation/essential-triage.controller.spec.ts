import { EssentialTriageController } from './essential-triage.controller';
import { EssentialTrainingExperience } from '../domain/essential-triage.policy';
import { EssentialTriageService } from '../application/essential-triage.service';
import { SubmitEssentialTriageDto } from './essential-triage.dto';
import {
  ProtocolObjective,
  TrainingLocation,
} from '../../catalog/domain/catalog.types';

describe('EssentialTriageController', () => {
  it('submits answers for the supplied order identifier', async () => {
    const result = {
      id: 'submission-id',
      orderId: 'order-id',
      customerId: 'customer-id',
      status: 'AWAITING_PROTOCOL',
      selectedProtocolCode: null,
      createdAt: new Date('2026-11-23T12:00:00.000Z'),
    };
    const submitForPaidOrder = jest.fn().mockResolvedValue(result);
    const listAwaitingProtocol = jest.fn().mockResolvedValue([]);
    const assignPublishedProtocol = jest.fn().mockResolvedValue(result);
    const service = {
      submitForPaidOrder,
      listAwaitingProtocol,
      assignPublishedProtocol,
    } as unknown as EssentialTriageService;
    const controller = new EssentialTriageController(service);
    const body: SubmitEssentialTriageDto = {
      objective: ProtocolObjective.HYPERTROPHY,
      trainingLocation: TrainingLocation.GYM,
      experience: EssentialTrainingExperience.BEGINNER,
      trainingDays: 3,
    };

    await expect(controller.submit('order-id', body)).resolves.toEqual(result);
    expect(submitForPaidOrder).toHaveBeenCalledWith('order-id', body);
  });
});
