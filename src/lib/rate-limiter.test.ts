import { describe, it, expect } from 'vitest';
import { checkRateLimit } from './rate-limiter';

describe('checkRateLimit', () => {
  it('allows requests under the limit', () => {
    const result = checkRateLimit('ip-1', { windowMs: 60_000, maxRequests: 5 });
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(4);
  });

  it('blocks requests over the limit', () => {
    const key = 'ip-2';
    const options = { windowMs: 60_000, maxRequests: 2 };

    checkRateLimit(key, options);
    checkRateLimit(key, options);
    const result = checkRateLimit(key, options);

    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
  });

  it('tracks different keys independently', () => {
    const options = { windowMs: 60_000, maxRequests: 1 };

    const r1 = checkRateLimit('ip-a', options);
    const r2 = checkRateLimit('ip-b', options);

    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
  });
});
