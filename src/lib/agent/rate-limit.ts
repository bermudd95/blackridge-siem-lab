/**
 * Simple fixed-window rate limiter for triage endpoints.
 * Intended for server use; safe to import from client for demos.
 */

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  resetMs: number;
};

export class RateLimiter {
  private hits = new Map<string, number[]>();

  constructor(
    private readonly maxHits: number,
    private readonly windowMs: number,
  ) {}

  check(key: string, now = Date.now()): RateLimitResult {
    const windowStart = now - this.windowMs;
    const prior = (this.hits.get(key) ?? []).filter((t) => t > windowStart);
    if (prior.length >= this.maxHits) {
      const oldest = prior[0] ?? now;
      this.hits.set(key, prior);
      return {
        allowed: false,
        remaining: 0,
        resetMs: Math.max(0, oldest + this.windowMs - now),
      };
    }
    prior.push(now);
    this.hits.set(key, prior);
    return {
      allowed: true,
      remaining: Math.max(0, this.maxHits - prior.length),
      resetMs: this.windowMs,
    };
  }

  clear(): void {
    this.hits.clear();
  }
}

/** Public site default: 20 triage calls / IP / minute. */
export const triageRateLimiter = new RateLimiter(20, 60_000);
