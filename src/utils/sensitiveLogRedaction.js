const secretKey = /^(?:privKey|privateKey|rootKey|chainKey|messageKeys|password|password_hash|access_token|refresh_token|reset_token|otp_hash|secret|api_key|apikey)$/i;
const installed = Symbol.for('cicero.sensitiveLogRedaction');

export function redactLogValue(value, seen = new WeakSet(), depth = 0) {
  if (typeof value === 'string') return value.replace(/\b(privKey|privateKey|rootKey|chainKey):\s*<Buffer[^>]*>/gi, '$1: [REDACTED]');
  if (!value || typeof value !== 'object') return value;
  if (depth > 12) return '[Truncated]';
  if (seen.has(value)) return '[Circular]';
  seen.add(value);
  if (value instanceof Date) return value.toISOString();
  if (Buffer.isBuffer(value)) return '[Buffer redacted]';
  if (Array.isArray(value)) return value.map(item => redactLogValue(item, seen, depth + 1));
  const entries = value instanceof Error
    ? Object.entries({ name: value.name, message: value.message, stack: value.stack, ...value })
    : Object.entries(value);
  return Object.fromEntries(entries.map(([key, entry]) => [key,
    secretKey.test(key) ? '[REDACTED]' : redactLogValue(entry, seen, depth + 1),
  ]));
}

export function installSensitiveLogRedaction(target = console) {
  if (target[installed]) return;
  Object.defineProperty(target, installed, { value: true });
  for (const method of ['log', 'info', 'warn', 'error', 'debug']) {
    const original = target[method]?.bind(target);
    if (original) target[method] = (...args) => original(...args.map(value => redactLogValue(value)));
  }
}
