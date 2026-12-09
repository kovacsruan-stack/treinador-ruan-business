import { createHash } from 'node:crypto';

const BASE_RETRY_DELAY_MS = 60_000;
const MAX_RETRY_DELAY_MS = 60 * 60 * 1000;
const MAX_JITTER_RATIO = 0.2;

/**
 * Returns a deterministic exponential backoff with bounded positive jitter.
 * A stable per-message seed spreads concurrent retries without making tests
 * or operational diagnosis depend on a non-reproducible random value.
 */
export function calculateWhatsAppRetryDelayMs(
  attempt: number,
  seed: string,
): number {
  if (!Number.isInteger(attempt) || attempt < 1) {
    throw new RangeError('A tentativa deve ser um inteiro maior que zero.');
  }
  if (typeof seed !== 'string' || seed.trim().length === 0) {
    throw new TypeError('A chave de distribuicao do retry e obrigatoria.');
  }

  const exponent = Math.min(attempt - 1, 16);
  const baseDelay = Math.min(
    BASE_RETRY_DELAY_MS * 2 ** exponent,
    MAX_RETRY_DELAY_MS,
  );
  const digest = createHash('sha256').update(seed).digest();
  const normalizedJitter = digest.readUInt32BE(0) / 0xffffffff;
  const jitter = Math.floor(baseDelay * MAX_JITTER_RATIO * normalizedJitter);

  return Math.min(baseDelay + jitter, MAX_RETRY_DELAY_MS);
}
