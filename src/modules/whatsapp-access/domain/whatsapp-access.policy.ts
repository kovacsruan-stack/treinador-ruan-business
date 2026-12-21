export enum WhatsAppAccessStatus {
  ACTIVE = 'ACTIVE',
  LIMITED = 'LIMITED',
  RECOVERY = 'RECOVERY',
  BLOCKED = 'BLOCKED',
}

export enum RecoveryMessageStatus {
  SCHEDULED = 'SCHEDULED',
  SENT = 'SENT',
  RESPONDED = 'RESPONDED',
  STOPPED = 'STOPPED',
  CONVERTED = 'CONVERTED',
}

export interface RecoveryScheduleItem {
  attemptNumber: 1 | 2 | 3;
  scheduledAt: Date;
}

const RECOVERY_OFFSETS_DAYS = [7, 15, 30] as const;

export function buildRecoverySchedule(startedAt: Date): RecoveryScheduleItem[] {
  if (Number.isNaN(startedAt.getTime())) {
    throw new Error('A data de início da recuperação é inválida.');
  }

  return RECOVERY_OFFSETS_DAYS.map((days, index) => ({
    attemptNumber: (index + 1) as 1 | 2 | 3,
    scheduledAt: new Date(startedAt.getTime() + days * 24 * 60 * 60 * 1000),
  }));
}

export interface WhatsAppAccessDecision {
  status: WhatsAppAccessStatus;
  canUseMemberFeatures: boolean;
  canReceiveRecoveryMessages: boolean;
}

export function resolveWhatsAppAccess(input: {
  subscriptionActive: boolean;
  paidThrough: Date | null;
  now: Date;
  marketingConsentAt: Date | null;
  marketingOptOutAt: Date | null;
}): WhatsAppAccessDecision {
  const hasConsent = Boolean(
    input.marketingConsentAt &&
      (!input.marketingOptOutAt ||
        input.marketingOptOutAt < input.marketingConsentAt),
  );

  if (input.subscriptionActive) {
    return {
      status: WhatsAppAccessStatus.ACTIVE,
      canUseMemberFeatures: true,
      canReceiveRecoveryMessages: false,
    };
  }

  if (input.paidThrough && input.paidThrough > input.now) {
    return {
      status: WhatsAppAccessStatus.ACTIVE,
      canUseMemberFeatures: true,
      canReceiveRecoveryMessages: false,
    };
  }

  if (!hasConsent) {
    return {
      status: WhatsAppAccessStatus.BLOCKED,
      canUseMemberFeatures: false,
      canReceiveRecoveryMessages: false,
    };
  }

  return {
    status: WhatsAppAccessStatus.RECOVERY,
    canUseMemberFeatures: false,
    canReceiveRecoveryMessages: true,
  };
}
