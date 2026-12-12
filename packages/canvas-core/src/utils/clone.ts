export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function clonePlainValue<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => clonePlainValue(item)) as unknown as T;
  }

  if (isPlainRecord(value)) {
    const copy: Record<string, unknown> = {};

    for (const [key, entryValue] of Object.entries(value)) {
      Object.defineProperty(copy, key, {
        value: clonePlainValue(entryValue),
        enumerable: true,
        writable: true,
        configurable: true
      });
    }

    return copy as T;
  }

  return value;
}
