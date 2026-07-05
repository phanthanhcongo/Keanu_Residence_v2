import { Injectable, ExecutionContext } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/**
 * Rate-limit guard that buckets requests per authenticated user instead of
 * per IP. This prevents one account from spamming mutating endpoints (e.g.
 * rapidly toggling a shortlist on/off) while still allowing many distinct
 * users behind the same NAT/proxy IP to operate normally. Falls back to the
 * client IP for unauthenticated requests.
 */
@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    const userId = req.user?.id;
    if (userId) return `user:${userId}`;

    // Fallback to IP (express 'trust proxy' is enabled, so req.ip respects
    // X-Forwarded-For). ips[0] is the original client when behind a proxy.
    const ip =
      (Array.isArray(req.ips) && req.ips.length ? req.ips[0] : req.ip) ||
      'unknown';
    return `ip:${ip}`;
  }
}
