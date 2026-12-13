import { Injectable, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { createHash, randomUUID } from 'node:crypto';

const SLIDING_WINDOW_SCRIPT = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local windowMs = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local member = ARGV[4]
redis.call('ZREMRANGEBYSCORE', key, '-inf', now - windowMs)
local count = redis.call('ZCARD', key)
if count >= limit then
  local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
  local resetAt = now + windowMs
  if oldest[2] then resetAt = tonumber(oldest[2]) + windowMs end
  redis.call('PEXPIRE', key, windowMs)
  return {0, count, resetAt}
end
redis.call('ZADD', key, now, member)
redis.call('PEXPIRE', key, windowMs)
return {1, count + 1, now + windowMs}
`;

@Injectable()
export class RateLimiterService implements OnModuleDestroy {
  private readonly redis: Redis;

  constructor() {
    this.redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
      maxRetriesPerRequest: 2,
      enableReadyCheck: true,
    });
    this.redis.on('error', (error) => console.error('Redis connection error:', error.message));
  }

  private subjectKey(ip: string): string {
    const digest = createHash('sha256').update(ip || 'unknown').digest('hex').slice(0, 32);
    return digest;
  }

  async isAllowed(ip: string, limit = 100, windowSeconds = 60): Promise<{ allowed: boolean; remaining: number; resetTime: number }> {
    const now = Date.now();
    const safeLimit = Math.max(1, Math.min(10000, Math.floor(limit)));
    const safeWindow = Math.max(1, Math.min(3600, Math.floor(windowSeconds))) * 1000;
    const key = `waf:rate:${this.subjectKey(ip)}`;
    const result = await this.redis.eval(SLIDING_WINDOW_SCRIPT, 1, key, String(now), String(safeWindow), String(safeLimit), `${now}:${randomUUID()}`) as [number, number, number];
    const allowed = Number(result[0]) === 1;
    const count = Number(result[1]);
    return { allowed, remaining: Math.max(0, safeLimit - count), resetTime: Number(result[2]) };
  }

  async isBlacklisted(ip: string): Promise<boolean> {
    return (await this.redis.sismember('waf:ip:blocklist', ip)) === 1;
  }

  async isWhitelisted(ip: string): Promise<boolean> {
    return (await this.redis.sismember('waf:ip:allowlist', ip)) === 1;
  }

  async blacklistIp(ip: string): Promise<void> {
    await this.redis.sadd('waf:ip:blocklist', ip);
    await this.redis.srem('waf:ip:allowlist', ip);
  }

  async whitelistIp(ip: string): Promise<void> {
    await this.redis.sadd('waf:ip:allowlist', ip);
    await this.redis.srem('waf:ip:blocklist', ip);
  }

  async getLists(): Promise<{ blocked: number; allowed: number }> {
    const [blocked, allowed] = await Promise.all([
      this.redis.scard('waf:ip:blocklist'),
      this.redis.scard('waf:ip:allowlist'),
    ]);
    return { blocked, allowed };
  }

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit();
  }
}
