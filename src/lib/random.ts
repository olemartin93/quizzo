// `crypto.randomUUID` only exists in secure contexts (https/localhost), but a
// dev server opened over the LAN is plain http, so build ids from
// `getRandomValues`, which is available everywhere.

export function randomId(bytes = 12): string {
  const data = new Uint8Array(bytes);
  crypto.getRandomValues(data);
  return Array.from(data, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** A random 6-digit game PIN (100000–999999). */
export function randomPin(): string {
  const data = new Uint32Array(1);
  crypto.getRandomValues(data);
  return String(100000 + ((data[0] ?? 0) % 900000));
}

/** A random element of a non-empty list. */
export function pickRandom<T>(items: readonly T[]): T {
  const data = new Uint32Array(1);
  crypto.getRandomValues(data);
  const item = items[(data[0] ?? 0) % items.length];
  if (item === undefined) throw new Error('pickRandom: empty list');
  return item;
}
