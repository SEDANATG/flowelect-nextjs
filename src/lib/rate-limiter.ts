/**
 * Simple in-memory rate limiter for Next.js API routes.
 * NOTE: In a multi-instance deployment, replace this with Redis.
 */

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

interface RateLimitStore {
  get(key: string): RateLimitEntry | undefined;
  set(key: string, entry: RateLimitEntry): void;
  delete(key: string): void;
  entries(): IterableIterator<[string, RateLimitEntry]>;
}

const memoryStore = new Map<string, RateLimitEntry>();

// Clean up expired entries every 60 seconds (only in Node runtime).
if (typeof process !== 'undefined' && process.env.NEXT_RUNTIME !== 'edge') {
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of memoryStore.entries()) {
      if (entry.resetAt < now) {
        memoryStore.delete(key);
      }
    }
  }, 60000);
}

export interface RateLimitOptions {
  windowMs: number; // Time window in milliseconds
  maxRequests: number; // Max requests per window
  keyPrefix?: string; // Optional prefix for the key
}

/**
 * Check if a request should be rate-limited.
 * @param identifier - Usually IP address or user ID
 * @param options - Rate limit configuration
 * @param store - Optional custom store (defaults to in-memory Map)
 * @returns Object with allowed flag, remaining requests, and reset time
 */
export function checkRateLimit(
  identifier: string,
  options: RateLimitOptions,
  store: RateLimitStore = memoryStore
): { allowed: boolean; remaining: number; resetAt: number } {
  const key = `${options.keyPrefix || 'rl'}:${identifier}`;
  const now = Date.now();
  const entry = store.get(key);

  if (!entry || entry.resetAt < now) {
    // First request or window expired
    const resetAt = now + options.windowMs;
    store.set(key, { count: 1, resetAt });
    return {
      allowed: true,
      remaining: options.maxRequests - 1,
      resetAt,
    };
  }

  entry.count += 1;

  if (entry.count > options.maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      resetAt: entry.resetAt,
    };
  }

  return {
    allowed: true,
    remaining: options.maxRequests - entry.count,
    resetAt: entry.resetAt,
  };
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function sanitizeIP(ip: string): string {
  // Basic normalization: trim, lowercase (for IPv6 consistency), and cap length.
  return ip.trim().toLowerCase().slice(0, 45);
}

/**
 * Get client IP from a Request.
 *
 * Trusts CF-Connecting-IP first (single-valued; Cloudflare overwrites any
 * client-supplied value when the request transits the tunnel), then the last
 * address in X-Forwarded-For (the one added by the closest trusted proxy).
 *
 * CAVEAT: Next.js route handlers cannot read the raw TCP peer IP (NextRequest.ip
 * was removed in Next 16), so this layer cannot verify that the request
 * actually came through a trusted proxy. The authoritative trust boundary is
 * enforced in the WordPress guard (hcte-api-guard.php) and the WSS bridge,
 * which CAN inspect REMOTE_ADDR / socket.remoteAddress and ignore forwarded
 * headers from untrusted peers. This limiter is defense-in-depth.
 *
 * If the app is ever exposed directly (not behind Cloudflare Tunnel), set
 * HCTE_TRUST_FORWARD_HEADERS=0 so spoofable headers are ignored and all
 * requests share the 'unknown' bucket rather than trusting attacker input.
 */
const TRUST_FORWARD_HEADERS = process.env.HCTE_TRUST_FORWARD_HEADERS !== '0';

export function getClientIP(request: Request): string {
  if (TRUST_FORWARD_HEADERS) {
    const cf = request.headers.get('cf-connecting-ip');
    if (isNonEmptyString(cf)) {
      const first = cf.split(',')[0].trim();
      if (isNonEmptyString(first)) {
        return sanitizeIP(first);
      }
    }

    const forwarded = request.headers.get('x-forwarded-for');
    if (isNonEmptyString(forwarded)) {
      const ips = forwarded
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (ips.length > 0) {
        return sanitizeIP(ips[ips.length - 1]);
      }
    }
  }

  return 'unknown';
}

export type { RateLimitStore };
