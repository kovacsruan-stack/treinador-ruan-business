export type ConsentChannel =
  | 'EMAIL'
  | 'WHATSAPP'
  | 'META_PIXEL'
  | 'UNSPECIFIED';
export type ConsentAction = 'GRANTED' | 'REVOKED';

export interface ConsentEvent {
  channel: ConsentChannel;
  action: ConsentAction;
  occurredAt: Date;
}

export function isMarketingChannelAuthorized(
  events: readonly ConsentEvent[],
  channel: Exclude<ConsentChannel, 'UNSPECIFIED'>,
): boolean {
  const latestApplicableEvent = events
    .filter(
      (event) => event.channel === channel || event.channel === 'UNSPECIFIED',
    )
    .slice()
    .sort(
      (left, right) => right.occurredAt.getTime() - left.occurredAt.getTime(),
    )[0];

  return (
    latestApplicableEvent?.action === 'GRANTED' &&
    latestApplicableEvent.channel === channel
  );
}
