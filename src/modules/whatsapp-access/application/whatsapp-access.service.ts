import { Injectable } from '@nestjs/common';
import {
  buildRecoverySchedule,
  resolveWhatsAppAccess,
  type RecoveryScheduleItem,
  type WhatsAppAccessDecision,
} from '../domain/whatsapp-access.policy';

export interface EvaluateWhatsAppAccessInput {
  subscriptionActive: boolean;
  paidThrough: Date | null;
  now?: Date;
  marketingConsentAt: Date | null;
  marketingOptOutAt: Date | null;
}

@Injectable()
export class WhatsAppAccessService {
  evaluate(input: EvaluateWhatsAppAccessInput): WhatsAppAccessDecision {
    return resolveWhatsAppAccess({ ...input, now: input.now ?? new Date() });
  }

  scheduleRecovery(startedAt: Date): RecoveryScheduleItem[] {
    return buildRecoverySchedule(startedAt);
  }
}
