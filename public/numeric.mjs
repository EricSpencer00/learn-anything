export function close(actual, expected) {
  if (!Number.isFinite(actual) || !Number.isFinite(expected)) return false;
  if (expected === 0) return Math.abs(actual) <= 1e-12;
  return Math.abs((actual - expected) / expected) <= 1e-7;
}
