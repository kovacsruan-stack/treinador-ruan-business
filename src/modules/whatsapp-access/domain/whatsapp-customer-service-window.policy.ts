const CUSTOMER_SERVICE_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Meta's customer-service window is valid only for timestamps that are not
 * in the future and are no older than 24 hours.
 */
export function isWithinWhatsAppCustomerServiceWindow(
  lastInboundAt: Date | null | undefined,
  now = Date.now(),
): boolean {
  if (!(lastInboundAt instanceof Date)) return false;
  const timestamp = lastInboundAt.getTime();
  if (!Number.isFinite(timestamp) || !Number.isFinite(now)) return false;

  const elapsed = now - timestamp;
  return elapsed >= 0 && elapsed <= CUSTOMER_SERVICE_WINDOW_MS;
}
