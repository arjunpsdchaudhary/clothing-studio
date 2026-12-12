let fallbackCounter = 0;

/**
 * Generates a canonical object ID. Consumers and tests can inject their own
 * generator wherever an ID factory is accepted.
 */
export function createDesignObjectId(): string {
  const cryptoApi = globalThis.crypto;

  if (cryptoApi && typeof cryptoApi.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }

  fallbackCounter += 1;
  return `object-${Date.now().toString(36)}-${fallbackCounter.toString(36)}`;
}
