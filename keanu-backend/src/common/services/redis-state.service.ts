import { Inject, Injectable } from '@nestjs/common';
import Redis from 'ioredis';

/**
 * Thin wrapper around a real ioredis client used for all application state
 * caching (villa/project read caches, OTP state, presence, OAuth state, etc.).
 *
 * NOTE: This intentionally bypasses @nestjs/cache-manager. With cache-manager v7
 * + cache-manager-ioredis-yet@2, the store wiring silently falls back to an
 * in-process Map (the `store` vs `stores` option mismatch in CacheModule), which
 * (a) is not shared across instances and (b) exposes no working `scan`, so
 * prefix-based invalidation became a no-op. Talking to ioredis directly keeps
 * reads/writes and SCAN-based invalidation consistent with the DB.
 */
@Injectable()
export class RedisStateService {
  constructor(@Inject('REDIS_CLIENT') private readonly redis: Redis) {}

  async getJson<T>(key: string): Promise<T | null> {
    const raw = await this.redis.get(key);
    if (raw === null || raw === undefined) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async setJson<T>(key: string, value: T, ttlMs: number): Promise<void> {
    const payload = JSON.stringify(value);
    if (ttlMs > 0) {
      await this.redis.set(key, payload, 'PX', ttlMs);
    } else {
      await this.redis.set(key, payload);
    }
  }

  async del(key: string): Promise<void> {
    await this.redis.del(key);
  }

  async delMany(keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    await this.redis.del(...keys);
  }

  /**
   * Delete every key matching the given prefix.
   * Used to invalidate hashed list caches (e.g. villas list) where the exact
   * key isn't known up front because it depends on the filter payload.
   */
  async delByPrefix(prefix: string): Promise<void> {
    let cursor = '0';
    do {
      const [nextCursor, keys] = await this.redis.scan(
        cursor,
        'MATCH',
        `${prefix}*`,
        'COUNT',
        100,
      );
      cursor = nextCursor;

      if (keys.length > 0) {
        await this.redis.del(...keys);
      }
    } while (cursor !== '0');
  }

  async scanJson<T>(prefix: string): Promise<T[]> {
    let cursor = '0';
    const items: T[] = [];

    do {
      const [nextCursor, keys] = await this.redis.scan(
        cursor,
        'MATCH',
        `${prefix}*`,
        'COUNT',
        100,
      );
      cursor = nextCursor;

      for (const key of keys) {
        const raw = await this.redis.get(key);
        if (raw) {
          try {
            items.push(JSON.parse(raw) as T);
          } catch {
            // skip malformed entries
          }
        }
      }
    } while (cursor !== '0');

    return items;
  }
}
