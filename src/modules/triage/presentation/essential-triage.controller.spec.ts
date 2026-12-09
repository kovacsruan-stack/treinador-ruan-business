import { UnauthorizedException } from '@nestjs/common';
import { EssentialTriageController } from './essential-triage.controller';
import { EssentialTrainingExperience } from '../domain/essential-triage.policy';
import { EssentialTriageService } from '../application/essential-triage.service';
import {
  SubmitEssentialTriageDto,
  SubmitPublicEssentialTriageDto,
} from './essential-triage.dto';
import { CheckoutConversationLinkService } from '../../checkout/application/checkout-conversation-link.service';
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
    const checkoutLinks = {
      validateTriageToken: jest.fn().mockResolvedValue('paid-order-id'),
    } as unknown as CheckoutConversationLinkService;
    const controller = new EssentialTriageController(service, checkoutLinks);
    const body: SubmitEssentialTriageDto = {
      objective: ProtocolObjective.HYPERTROPHY,
      trainingLocation: TrainingLocation.GYM,
      experience: EssentialTrainingExperience.BEGINNER,
      trainingDays: 3,
    };

    await expect(controller.submit('order-id', body)).resolves.toEqual(result);
    expect(submitForPaidOrder).toHaveBeenCalledWith('order-id', body);
  });

  it('submits public triage only after validating the signed paid-order token', async () => {
    const submitForPaidOrder = jest
      .fn()
      .mockResolvedValue({ status: 'MATCHED' });
    const validateTriageToken = jest.fn().mockResolvedValue('paid-order-id');
    const service = {
      submitForPaidOrder,
      listAwaitingProtocol: jest.fn(),
      assignPublishedProtocol: jest.fn(),
    } as unknown as EssentialTriageService;
    const checkoutLinks = {
      validateTriageToken,
    } as unknown as CheckoutConversationLinkService;
    const controller = new EssentialTriageController(service, checkoutLinks);
    const body: SubmitPublicEssentialTriageDto = {
      token: 'a'.repeat(43) + '.' + 'b'.repeat(43),
      objective: ProtocolObjective.HYPERTROPHY,
      trainingLocation: TrainingLocation.GYM,
      experience: EssentialTrainingExperience.BEGINNER,
      trainingDays: 3,
    };

    await expect(controller.submitPublic(body)).resolves.toEqual({
      status: 'MATCHED',
    });
    expect(validateTriageToken).toHaveBeenCalledWith(body.token);
    expect(submitForPaidOrder).toHaveBeenCalledWith('paid-order-id', {
      objective: body.objective,
      trainingLocation: body.trainingLocation,
      experience: body.experience,
      trainingDays: body.trainingDays,
    });
  });

  it('rejects public triage when the signed token is invalid or expired', async () => {
    const submitForPaidOrder = jest.fn();
    const service = {
      submitForPaidOrder,
      listAwaitingProtocol: jest.fn(),
      assignPublishedProtocol: jest.fn(),
    } as unknown as EssentialTriageService;
    const checkoutLinks = {
      validateTriageToken: jest.fn().mockResolvedValue(null),
    } as unknown as CheckoutConversationLinkService;
    const controller = new EssentialTriageController(service, checkoutLinks);

    await expect(
      controller.submitPublic({
        token: 'a'.repeat(43) + '.' + 'b'.repeat(43),
        objective: ProtocolObjective.HYPERTROPHY,
        trainingLocation: TrainingLocation.GYM,
        experience: EssentialTrainingExperience.BEGINNER,
        trainingDays: 3,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(submitForPaidOrder).not.toHaveBeenCalled();
  });
});
